import { describe, expect, it, jest } from 'bun:test';
import { OrderConcurrencyError } from 'src/domain/repositories/order.repository';
import { createTestOrder } from '../../../test/fixtures/order.fixture';
import { OrderPrismaRepository } from './order-prisma.repository';

function repoWith(updateManyCount: number) {
  const updateMany = jest.fn(async () => ({ count: updateManyCount }));
  const txHost = { tx: { order: { updateMany } } };
  return { repo: new OrderPrismaRepository(txHost as any), updateMany };
}

describe('OrderPrismaRepository.update — concorrência otimista', () => {
  it('grava condicionado à versão lida e incrementa a versão', async () => {
    const { repo, updateMany } = repoWith(1);
    const order = createTestOrder();
    order.markPersisted(3);

    await repo.update(order);

    const args = (updateMany.mock.calls[0] as any[])[0];
    expect(args.where).toEqual({ id: order.id.toJSON(), version: 3 });
    expect(args.data.version).toEqual({ increment: 1 });
    expect(order.version).toBe(4);
  });

  it('lança OrderConcurrencyError quando outra escrita mudou a versão', async () => {
    const { repo } = repoWith(0);
    const order = createTestOrder();
    order.markPersisted(3);

    await expect(repo.update(order)).rejects.toBeInstanceOf(
      OrderConcurrencyError,
    );
    expect(order.version).toBe(3);
  });
});
