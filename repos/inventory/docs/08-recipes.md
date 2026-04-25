# 08 — Receitas (passo a passo)

> Siga **literalmente** para reproduzir o padrão. Cada receita assume que você já leu os capítulos 01–07.

---

## Receita A — Adicionar um novo evento em um agregado existente

Exemplo fictício: emitir `OrderCancelled` quando um pedido é cancelado.

### 1. Criar o payload

`src/domain/events/order-cancelled.payload.ts`

```ts
export type OrderCancelledPayload = {
  orderId: string;
  cancelledAt: string;
  reason: string;
};
```

### 2. Adicionar a routing key

`src/domain/events/routing-keys.ts`

```ts
export const ORDER_CANCELLED_ROUTING_KEY = 'order.cancelled';
```

### 3. Criar o evento

`src/domain/events/order-cancelled.event.ts`

```ts
import { Id } from '../@shared/id';
import { DomainEvent } from './domain-event';
import { OrderCancelledPayload } from './order-cancelled.payload';
import { ORDER_CANCELLED_ROUTING_KEY } from './routing-keys';

export class OrderCancelledEvent extends DomainEvent<OrderCancelledPayload> {
  static readonly EVENT_TYPE = ORDER_CANCELLED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(readonly orderId: Id, readonly reason: string) {
    super();
  }

  get eventType() { return OrderCancelledEvent.EVENT_TYPE; }
  get eventVersion() { return OrderCancelledEvent.EVENT_VERSION; }
  get aggregateType() { return 'Order'; }
  get aggregateId() { return this.orderId.toJSON(); }

  toPayload(): OrderCancelledPayload {
    return {
      orderId: this.orderId.toJSON(),
      cancelledAt: this.occurredAt.toISOString(),
      reason: this.reason,
    };
  }
}
```

### 4. Emitir no agregado

Em `Order`:

```ts
cancel(reason: string): void {
  if (this._status === OrderStatus.CANCELLED) {
    throw new Error('Order already cancelled');
  }
  this._status = OrderStatus.CANCELLED;
  this.apply(new OrderCancelledEvent(this.id, reason));
}
```

Nada mais a fazer no domínio. O publisher e a outbox pegam o evento automaticamente quando o handler chamar `publishFrom`.

---

## Receita B — Adicionar um novo command (sem novo agregado)

Exemplo: `CancelOrder`.

### 1. Criar o handler

`src/application/order/commands/cancel-order.handler.ts`

```ts
import { Transactional } from '@nestjs-cls/transactional';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { Id } from 'src/domain/@shared/id';
import { OrderRepository } from 'src/domain/repositories/order.repository';
import { DomainEventPublisher } from '../../@shared/domain-event.publisher';

const PRODUCER = 'api-gateway';

export interface CancelOrderResult {
  id: string;
  correlationId: string;
}

export class CancelOrderCommand implements ICommand {
  constructor(
    public readonly orderId: string,
    public readonly reason: string,
  ) {}
}

@CommandHandler(CancelOrderCommand)
export class CancelOrderHandler implements ICommandHandler<CancelOrderCommand, CancelOrderResult> {
  constructor(
    private readonly repo: OrderRepository,
    private readonly publisher: DomainEventPublisher,
  ) {}

  @Transactional()
  async execute(cmd: CancelOrderCommand): Promise<CancelOrderResult> {
    const order = await this.repo.findById(new Id(cmd.orderId));
    if (!order) throw new NotFoundException('Order not found');
    order.cancel(cmd.reason);
    // save precisa suportar update — adicione método se ainda não existe
    const { correlationId } = await this.publisher.publishFrom(order, { producer: PRODUCER });
    return { id: cmd.orderId, correlationId };
  }
}
```

### 2. DTOs

- `src/application/order/dto/cancel-order.input.ts` com `@InputType`.
- (Se a resposta for nova) `src/application/order/dto/cancelled-order.model.ts` com `@ObjectType`.

### 3. Registrar no módulo

`src/application/order/order.module.ts` — adicionar `CancelOrderHandler` em `providers` e (se for exposto fora) em `exports`.

### 4. Mutation no resolver

`src/infrastructure/entrypoint/order.resolver.ts` — adicionar:

```ts
@Mutation(() => CancelledOrder, { description: 'Cancela um pedido' })
cancelOrder(@Args('input') input: CancelOrderInput): Promise<CancelledOrder> {
  return this.commandBus.execute(
    new CancelOrderCommand(input.orderId, input.reason),
  );
}
```

---

## Receita C — Adicionar um novo agregado (ex.: `Payment`)

> Este repositório é `api-gateway` — a menos que o novo agregado **nasça** no gateway, ele pertence a outro serviço. Siga esta receita apenas se o agregado for criado via escrita neste serviço.

### 1. Domínio

- `src/domain/model/payment.aggregate.ts` — estender `AggregateRoot`, com `create(...)`, `fromJSON(...)`, `pullDomainEvents()`, `toJSON()`.
- `src/domain/model/payment-status.enum.ts`.
- `src/domain/repositories/payment.repository.ts` — classe `abstract` com `save`/`findById`.
- Eventos em `src/domain/events/payment-*.event.ts` + `*.payload.ts` + routing keys.

### 2. Prisma

- Adicionar `model Payment` em `prisma/schema.prisma` (seguir o padrão de `Order`: `id String @id @default(uuid())`, timestamps, enum).
- Rodar `prisma migrate dev --name add-payment`.

### 3. Infra

- `src/infrastructure/repositories/payment.mapper.ts` (`toPersistence`, `toDomain`).
- `src/infrastructure/repositories/payment-prisma.repository.ts` estendendo `PaymentRepository` e usando `TransactionHost`.
- Registrar em `InfrastructureModule`:
  - `providers: [..., PaymentPrismaRepository, { provide: PaymentRepository, useExisting: PaymentPrismaRepository }]`
  - `exports: [..., PaymentRepository]`

### 4. Aplicação

- `src/application/payment/payment.module.ts` (mesmo template de `order.module.ts`).
- Command handler(s), DTOs, factory.
- Registrar `PaymentModule` em `ApplicationModule`.

### 5. Entrypoint

- Resolver em `src/infrastructure/entrypoint/payment.resolver.ts`.
- Adicionar o provider em `EntrypointModule`.

---

## Receita D — Expor uma Query GraphQL de leitura

Simples (sem CQRS), lê direto do Prisma.

1. DTO em `application/<contexto>/dto/<nome>.model.ts` (`@ObjectType`).
2. Resolver em `infrastructure/entrypoint/<nome>.resolver.ts` com `constructor(private readonly prisma: PrismaService)` e método `@Query(() => [Model])`.
3. Registrar no `EntrypointModule`.

Se a query cruzar agregados ou exigir projeção complexa, considerar um read-model dedicado (ainda não usado neste repo — documentar decisão aqui antes de criar).

---

## Receita E — Encadear eventos (propagar `correlationId` / `causationId`)

Aplicável quando um consumer recebe um evento e precisa emitir outro como reação.

> No `api-gateway` **atual** não há consumers no write-path (esse cenário está mais presente em `payment`, `inventory`, etc.), mas o contrato é o mesmo.

Dentro do handler acionado pelo consumer:

```ts
await this.publisher.publish(aggregate.pullDomainEvents(), {
  producer: PRODUCER,
  correlationId: incomingEnvelope.correlationId,
  causationId: incomingEnvelope.eventId,
});
```

---

## Receita F — Adicionar testes unitários para o outbox worker

Ver `src/infrastructure/outbox/outbox-worker.service.spec.ts` como referência. Pontos importantes:

- Mockar `PrismaClient` e `RabbitmqService`.
- Testar os três caminhos: sucesso, falha de publish (incrementa `attempts`), falha de update pós-publish (retry inline).
- Configurar variáveis de ambiente antes de instanciar o service (`process.env.OUTBOX_POLL_MS = '1'`, etc.).

---

## Checklist final (antes de commitar qualquer coisa nova)

- [ ] Nenhum import de framework/Prisma em `src/domain/**`.
- [ ] `@Transactional()` presente em todo handler que escreve.
- [ ] `PRODUCER = 'api-gateway'` usado no `publishFrom`.
- [ ] Evento: `EVENT_TYPE === routingKey` e `EVENT_VERSION` definido.
- [ ] Payload só com JSON-friendly (sem `Date`, sem VOs).
- [ ] Repositório retorna agregado, nunca tipo Prisma.
- [ ] `{ provide: XRepository, useExisting: XPrismaRepository }` em `InfrastructureModule`.
- [ ] `pullDomainEvents()` é o único caminho para drenar eventos do agregado.
- [ ] DTOs GraphQL em `application/`; resolvers em `infrastructure/entrypoint/`.
- [ ] Linter passa (`pnpm run lint`). Build passa (`pnpm run build`).
- [ ] `prisma/schema.prisma` alterado? Migration gerada e committed.
