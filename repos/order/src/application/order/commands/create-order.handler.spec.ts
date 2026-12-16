import { beforeEach, describe, expect, it, jest, mock } from 'bun:test';
import { ConflictException } from '@nestjs/common';

// Sem CLS no teste unitário: @Transactional vira no-op.
mock.module('@nestjs-cls/transactional', () => ({
  Transactional:
    () => (_target: unknown, _key: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

// require (não import estático) para que o mock acima valha antes de o
// decorator ser aplicado na classe.
type HandlerModule = typeof import('./create-order.handler');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const handlerModule = require('./create-order.handler') as HandlerModule;
const { CreateOrderCommand, CreateOrderHandler, hashCreateOrderRequest } =
  handlerModule;

type Input = ConstructorParameters<typeof CreateOrderCommand>[0];

function input(overrides: Partial<Input> = {}): Input {
  return {
    customerId: 1001,
    shopId: 2001,
    installments: 1,
    items: [
      {
        quantity: 2,
        productPriceInCents: 1500,
        shopProduct: {
          id: 'product-1',
          name: 'Cerveja',
          shopId: 2001,
          priceInCents: 1500,
        },
      },
    ],
    ...overrides,
  } as Input;
}

type Stored = { order: any; correlationId: string; requestHash: string | null };

function makeRepo() {
  const byKey = new Map<string, Stored>();
  return {
    byKey,
    save: jest.fn(async (order: any, meta: any) => {
      if (meta.idempotencyKey) {
        const k = `${order.toJSON().customerId}:${meta.idempotencyKey}`;
        if (byKey.has(k)) {
          throw Object.assign(new Error('Unique constraint failed'), {
            code: 'P2002',
          });
        }
        byKey.set(k, {
          order,
          correlationId: meta.correlationId,
          requestHash: meta.requestHash ?? null,
        });
      }
      return { createdAt: new Date() };
    }),
    update: jest.fn(),
    findById: jest.fn(),
    findByIdempotencyKey: jest.fn(
      async (customerId: string, key: string) =>
        byKey.get(`${customerId}:${key}`) ?? null,
    ),
  };
}

function makePublisher() {
  return {
    publishFrom: jest.fn(
      async (_source: unknown, ctx: { correlationId?: string }) => ({
        correlationId: ctx.correlationId ?? 'generated',
        publishedCount: 1,
      }),
    ),
  };
}

const KEY = '7b0e3c1a-2f4d-4e8a-9c21-7d4e5f6a8b90';

describe('CreateOrderHandler — idempotência', () => {
  let repo: ReturnType<typeof makeRepo>;
  let publisher: ReturnType<typeof makePublisher>;
  let handler: InstanceType<typeof CreateOrderHandler>;

  beforeEach(() => {
    repo = makeRepo();
    publisher = makePublisher();
    handler = new CreateOrderHandler(repo as any, publisher as any);
  });

  it('cria um pedido e grava a chave, o hash e o correlationId', async () => {
    const result = await handler.execute(
      new CreateOrderCommand(input({ idempotencyKey: KEY })),
    );

    expect(result.totalInCents).toBe(3000);
    expect(repo.save).toHaveBeenCalledTimes(1);
    const meta = repo.save.mock.calls[0][1];
    expect(meta.idempotencyKey).toBe(KEY);
    expect(meta.requestHash).toBe(hashCreateOrderRequest(input()));
    expect(meta.correlationId).toBe(result.correlationId);
    expect(publisher.publishFrom.mock.calls[0][1].correlationId).toBe(
      result.correlationId,
    );
  });

  it('repetir a mesma chave devolve o mesmo pedido sem publicar de novo', async () => {
    const first = await handler.execute(
      new CreateOrderCommand(input({ idempotencyKey: KEY })),
    );
    const second = await handler.execute(
      new CreateOrderCommand(input({ idempotencyKey: KEY })),
    );

    expect(second).toEqual(first);
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(publisher.publishFrom).toHaveBeenCalledTimes(1);
  });

  it('a mesma chave com outro carrinho é rejeitada com 409', async () => {
    await handler.execute(
      new CreateOrderCommand(input({ idempotencyKey: KEY })),
    );

    await expect(
      handler.execute(
        new CreateOrderCommand(input({ idempotencyKey: KEY, installments: 2 })),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('corrida: perdedor da constraint única devolve o pedido vencedor', async () => {
    const winner = await handler.execute(
      new CreateOrderCommand(input({ idempotencyKey: KEY })),
    );
    // Simula a outra requisição que leu antes do vencedor gravar.
    repo.findByIdempotencyKey.mockImplementationOnce(async () => null);

    const loser = await handler.execute(
      new CreateOrderCommand(input({ idempotencyKey: KEY })),
    );

    expect(loser).toEqual(winner);
    expect(repo.save).toHaveBeenCalledTimes(2);
  });

  it('sem chave mantém o comportamento antigo (cria sempre)', async () => {
    await handler.execute(new CreateOrderCommand(input()));
    await handler.execute(new CreateOrderCommand(input()));

    expect(repo.save).toHaveBeenCalledTimes(2);
    expect(repo.findByIdempotencyKey).not.toHaveBeenCalled();
  });

  it('chave em formato inválido é rejeitada antes de gravar', async () => {
    await expect(
      handler.execute(new CreateOrderCommand(input({ idempotencyKey: 'a b' }))),
    ).rejects.toThrow('idempotencyKey');
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('o hash muda quando o carrinho muda', () => {
    const base = hashCreateOrderRequest(input());
    const otherQty = hashCreateOrderRequest(
      input({
        items: [
          { ...(input().items[0] as object), quantity: 3 },
        ] as Input['items'],
      }),
    );
    expect(otherQty).not.toBe(base);
    expect(hashCreateOrderRequest(input())).toBe(base);
  });
});
