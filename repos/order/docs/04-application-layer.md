# 04 — Camada de Aplicação

## Responsabilidade

Orquestrar casos de uso (write-side): receber um comando, construir o agregado via factory, persistir, publicar eventos. **Sem regra de negócio** — regra vive no domínio. **Sem detalhe técnico** — detalhe vive na infraestrutura.

## Commands (CQRS)

Arquivo canônico: `application/<contexto>/commands/<acao>-<entidade>.handler.ts`. Exporta duas classes:

1. `XxxCommand implements ICommand` — DTO do comando, apenas `public readonly payload`.
2. `XxxHandler implements ICommandHandler<XxxCommand, ResultType>` — com `@CommandHandler(XxxCommand)`.

### Template mínimo

```ts
import { Transactional } from '@nestjs-cls/transactional';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';

const PRODUCER = 'order-service';

export interface CreateXResult { id: string; correlationId: string; /* ... */ }

export class CreateXCommand implements ICommand {
  constructor(public readonly payload: CreateXInput) {}
}

@CommandHandler(CreateXCommand)
export class CreateXHandler implements ICommandHandler<CreateXCommand, CreateXResult> {
  constructor(
    private readonly repo: XRepository,
    private readonly domainEventPublisher: DomainEventPublisher,
  ) {}

  @Transactional()
  async execute(command: CreateXCommand): Promise<CreateXResult> {
    const aggregate = buildXFromCreateInput(command.payload);
    await this.repo.save(aggregate);
    const { correlationId } = await this.domainEventPublisher.publishFrom(
      aggregate,
      { producer: PRODUCER },
    );
    return { /* ... */, correlationId };
  }
}
```

### Regras duras do handler

1. **Sempre `@Transactional()`.** Sem exceção. Event store + outbox + repositório precisam da mesma tx.
2. **Dependências via construtor** — nunca usar `@Inject(TOKEN)` com string. Injete a classe `abstract` (`OrderRepository`, `DomainEventPublisher`).
3. **`PRODUCER = '<serviço>-service'`** como constante no topo do arquivo (`'order-service'`, `'payment-service'`, `'inventory-service'`). É o identificador do serviço no envelope.
4. **Não publicar eventos manualmente.** Sempre `domainEventPublisher.publishFrom(aggregate, { producer })`.
5. **Retorno inclui `correlationId`.** É parte do contrato — o cliente usa para consultar `eventTimeline`.
6. **Validações de input** ficam na factory (retornam `BadRequestException`). Invariantes de domínio ficam no agregado (retornam `Error` e a factory converte).
7. **Handler não conhece Prisma nem RabbitMQ.**

## Factories (`application/<contexto>/factories/`)

- Função `buildXFromCreateInput(input)` — pura, sem estado.
- Responsável por:
  1. Validar input (`validateCreateXInput`, lançando `BadRequestException` com mensagem amigável).
  2. Converter primitivos em VOs (`new Id(...)`, `Cents.create(...)`).
  3. Chamar `Aggregate.create(...)` e converter erros de domínio em `BadRequestException`.
- Nome da função no padrão `build<Entidade>From<Origem>Input`.

Exemplo:

```30:54:repos/order/src/application/order/factories/create-order.factory.ts
/** Monta o agregado `Order` a partir do input GraphQL (id do pedido = UUID novo). */
export function buildOrderFromCreateInput(input: CreateOrderInput): Order {
  validateCreateOrderInput(input);
  const orderId = new Id(randomUUID());
  const items = input.items.map((row) =>
    OrderItem.create(
      orderId,
      new Id(row.shopProduct.id),
      row.shopProduct.name,
      row.quantity,
      Cents.create(row.productPriceInCents),
    ),
  );
  try {
    return Order.create(
      orderId,
      new Id(String(input.customerId)),
      new Id(String(input.shopId)),
      items,
      input.installments,
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Invalid order';
    throw new BadRequestException(message);
  }
}
```

## DTOs GraphQL (`application/<contexto>/dto/`)

- `@InputType()` com campos `@Field(...)` tipados (`Int`, `Float`, `ID`, etc.). Arquivos `*.input.ts`.
- `@ObjectType()` para respostas. Arquivos `*.model.ts`.
- `registerEnumType(EnumPrisma, { name: 'OrderStatus' })` quando um enum do Prisma é exposto via GraphQL — feito **uma única vez** no arquivo `*.model.ts` onde o enum é usado primeiro (ver `application/order/dto/order.model.ts`).
- O campo `correlationId` (quando aplicável) deve ter `description` explícita.

## `DomainEventPublisher` (`application/@shared/`)

Concerns cross-cutting de publicação. **Não duplicar essa lógica em handlers.**

Contrato:

```ts
publishFrom(source: DomainEventSource, context: PublishContext): Promise<PublishResult>
publish(events: DomainEvent[], context: PublishContext): Promise<PublishResult>
```

Interface mínima aceita:

```15:19:repos/kernel/src/application/@shared/domain-event.publisher.ts
export interface DomainEventSource {
  pullDomainEvents(): DomainEvent[];
}
```

Qualquer agregado que siga o padrão satisfaz automaticamente.

Para cada evento pendente, o publisher:

1. `nextVersion = eventStore.nextVersion(aggregateType, aggregateId)`.
2. `eventStore.append({ eventId, aggregateType, aggregateId, aggregateVersion: nextVersion, eventType, eventVersion, payload, occurredAt })`.
3. Monta envelope com `buildDomainEventEnvelope(...)` reaproveitando `eventId`.
4. `outbox.enqueue({ domainEventId: eventId, routingKey: event.eventType, envelope, correlationId, causationId })`.

**Correlação:** `context.correlationId` pode vir preenchido (ex.: um consumer que dispara novo comando) ou ser gerado (`newCorrelationId()`) se omitido. O mesmo `correlationId` é aplicado a **todos** os eventos de uma chamada `publish`/`publishFrom`.

**Causação:** `causationId` (opcional) aponta para o `eventId` que motivou este novo comando. Útil para reconstruir cadeias.

## Envelope de integração (`application/@shared/domain-event.envelope.ts`)

```14:27:repos/kernel/src/application/@shared/domain-event.envelope.ts
/**
 * Envelope de integração gravado no outbox e publicado na fila.
 *
 * O `eventId` aqui é o mesmo gerado pelo `DomainEvent` no domínio; isso
 * amarra o registro do stream (`OrderDomainEvent`) ao envelope publicado,
 * simplificando rastreabilidade e dedupe no consumidor.
 */
export type DomainEventEnvelope<T> = {
  eventId: string;
  eventType: string;
  eventVersion: number;
  occurredAt: string;       // ISO string
  producer: string;
  correlationId: string;
  causationId?: string;
  payload: T;
  metadata?: EventMetadata;
};
```

Metadados padrão: `{ environment: NODE_ENV ?? 'development' }`. `traceId` é opcional e reservado para integração futura com OpenTelemetry.

## Módulos

- Cada contexto tem `application/<contexto>/<contexto>.module.ts`.
- `providers` inclui todos os handlers do contexto **e** o `DomainEventPublisher`.
- `imports`: sempre `CqrsModule` + `InfrastructureModule` (para ter acesso a `OrderRepository`, `DomainEventStore`, `Outbox`).
- `exports`: o(s) handler(s) se outro módulo precisa dispará-los direto.

```1:12:repos/order/src/application/order/order.module.ts
import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { InfrastructureModule } from '../../infrastructure/infrastructure.module';
import { DomainEventPublisher } from '../@shared/domain-event.publisher';
import { CreateOrderHandler } from './commands/create-order.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [CreateOrderHandler, DomainEventPublisher],
  exports: [CreateOrderHandler],
})
export class OrderModule {}
```

Depois, registrar em `application/application.module.ts`.
