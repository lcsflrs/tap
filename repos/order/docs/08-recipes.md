# 08 — Receitas (passo a passo)

> Siga **literalmente** para reproduzir o padrão. Cada receita assume que você já leu os capítulos 01–07.

## Antes de qualquer receita: importe, não copie

O scaffolding EDA vive em `@tap/kernel` e é consumido como dependência (`"@tap/kernel": "workspace:*"`). **Nenhuma** receita abaixo cria arquivo de outbox, event store, envelope, worker, dedupe ou conexão RabbitMQ — tudo isso já existe e é genérico.

| Importe de | Símbolos |
|---|---|
| `@tap/kernel/domain` | `AggregateRoot`, `Entity`, `ValueObject`, `Id`, `Cents`, `ToJSON`, `DomainEvent`, `DomainEventStore`, `Outbox`, `ProcessedInboundEventRepository` |
| `@tap/kernel/application` | `DomainEventPublisher`, `DomainEventEnvelope`, `parseDomainEventEnvelope`, `buildDomainEventEnvelope`, `newCorrelationId` |
| `@tap/kernel/infrastructure` | `PrismaModule`, `extractSchemaFromUrl`, `DOMAIN_EVENT_DELEGATE`, `PrismaDomainEventStore`, `PrismaOutbox`, `PrismaProcessedInboundEventRepository`, `OutboxModule`, `RabbitmqModule`, `RabbitmqService`, `EXCHANGE_NAME`, `AllExceptionsFilter` |
| `@tap/contracts/order/v1` | Tipos e serviço gRPC gerados do `.proto` (usados pelo `order` e pelo `api-gateway`) |

Se uma receita parece exigir um arquivo novo em `src/domain/@shared/`, `src/application/@shared/domain-event.*` ou `src/infrastructure/{outbox,rabbitmq,events,processed-inbound}/`, pare: isso é duplicação do kernel.

Para criar um serviço participante inteiro (novo membro do workspace), a receita é [`docs/recipes/novo-servico-participante.md`](../../../docs/recipes/novo-servico-participante.md).

---

## Receita A — Adicionar um novo evento em um agregado existente

Cobre o **lado produtor**: declarar o fato e emiti-lo. Se algum outro serviço vai reagir a ele, siga depois a [Receita C](#receita-c--adicionar-um-novo-evento-de-integração-ponta-a-ponta), que continua daqui.

Exemplo usado nesta receita e na C: `order.cancelled`.

> **O exemplo pressupõe um `OrderStatus.CANCELLED` que não existe hoje.** A migration `20260607120000_saga_orchestration` colapsou deliberadamente `CANCELLED` em `FAILED`. Introduzir um estado terminal novo exige três mudanças coordenadas (enum de domínio, enum no `schema.prisma`, migration) e, por reverter uma decisão anterior, um ADR em `docs/adr/`. Leia os passos abaixo pela mecânica do evento, não como autorização para adicionar o status.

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
import { DomainEvent, Id } from '@tap/kernel/domain';
import { OrderCancelledPayload } from './order-cancelled.payload';
import { ORDER_CANCELLED_ROUTING_KEY } from './routing-keys';

export class OrderCancelledEvent extends DomainEvent<OrderCancelledPayload> {
  static readonly EVENT_TYPE = ORDER_CANCELLED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly orderId: Id,
    readonly reason: string,
  ) {
    super();
  }

  get eventType(): string {
    return OrderCancelledEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return OrderCancelledEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Order';
  }

  get aggregateId(): string {
    return this.orderId.toJSON();
  }

  toPayload(): OrderCancelledPayload {
    return {
      orderId: this.orderId.toJSON(),
      cancelledAt: this.occurredAt.toISOString(),
      reason: this.reason,
    };
  }
}
```

Existe uma segunda forma igualmente aceita, usada pelos eventos de comando da saga (`OrderInventoryReservationRequestedEvent`): o construtor recebe o payload pronto e `toPayload()` só o devolve. Use-a quando o payload já chega montado do handler; use a forma acima quando o evento recebe VOs do agregado e precisa serializá-los.

### 4. Emitir no agregado

Em `Order` (`src/domain/model/order.aggregate.ts`):

```ts
cancel(reason: string): void {
  if (this.isTerminal()) {
    throw new Error(`Order already in terminal state: ${this._status}`);
  }
  this._status = OrderStatus.CANCELLED;
  this._sagaStep = OrderSagaStep.DONE;   // estado terminal encerra a saga
  this.apply(new OrderCancelledEvent(this.id, reason));
}
```

Invariantes ficam no agregado, não no handler: quem decide se a transição é legal é o `Order`. E **todo estado terminal precisa acertar o `sagaStep`** — senão o pedido continua avançando quando chegar o próximo fato da saga (`payment.approved`, `inventory.confirmed`).

**Nada mais a fazer no caminho de publicação.** O `DomainEventPublisher` do kernel drena o evento com `pullDomainEvents()` quando o handler chamar `publishFrom`, apenda no event store e enfileira na outbox na mesma transação. O `OutboxWorkerService` publica no broker.

---

## Receita B — Adicionar um novo command (sem novo agregado)

Exemplo: `CancelOrder`, disparado por uma mutation.

### 1. Criar o handler

`src/application/order/commands/cancel-order.handler.ts`

```ts
import { Transactional } from '@nestjs-cls/transactional';
import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { DomainEventPublisher } from '@tap/kernel/application';
import { OrderRepository } from 'src/domain/repositories/order.repository';

const PRODUCER = 'order-service';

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
export class CancelOrderHandler
  implements ICommandHandler<CancelOrderCommand, CancelOrderResult>
{
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly domainEventPublisher: DomainEventPublisher,
  ) {}

  @Transactional()
  async execute(command: CancelOrderCommand): Promise<CancelOrderResult> {
    const order = await this.orderRepository.findById(new Id(command.orderId));
    if (!order) {
      throw new NotFoundException(`Order ${command.orderId} not found`);
    }

    order.cancel(command.reason);
    await this.orderRepository.update(order);

    const { correlationId } = await this.domainEventPublisher.publishFrom(order, {
      producer: PRODUCER,
    });

    return { id: command.orderId, correlationId };
  }
}
```

`PRODUCER` é sempre `'<serviço>-service'` — `'order-service'`, `'payment-service'`, `'inventory-service'`.

### 2. DTOs

- `src/application/order/dto/cancel-order.input.ts` com `@InputType`.
- (Se a resposta for nova) `src/application/order/dto/cancelled-order.model.ts` com `@ObjectType`.

### 3. Registrar no módulo

`src/application/order/order.module.ts` — adicionar `CancelOrderHandler` em `providers` e (se for exposto fora) em `exports`.

### 4. Entrypoint

`src/infrastructure/entrypoint/order.resolver.ts`:

```ts
@Mutation(() => CancelledOrder, { description: 'Cancela um pedido' })
cancelOrder(@Args('input') input: CancelOrderInput): Promise<CancelledOrder> {
  return this.commandBus.execute(
    new CancelOrderCommand(input.orderId, input.reason),
  );
}
```

Se a operação também precisa ser chamada pelo `api-gateway`, ela passa por gRPC: adicione o RPC em `repos/contracts/proto/order/v1/order.proto`, rode `bun run --cwd repos/contracts generate` e implemente o método em `src/infrastructure/entrypoint/order.grpc-controller.ts`. **Nunca** edite `repos/contracts/src/generated/**` à mão.

---

## Receita C — Adicionar um novo evento de integração (ponta a ponta)

Esta é a receita canônica: um serviço **emite** um fato e outro serviço **reage** a ele. Exemplo usado abaixo: `order.cancelled` emitido pelo `order` e consumido pelo `inventory` para liberar o estoque reservado.

O exemplo é ilustrativo e depende do `OrderStatus.CANCELLED` que a Receita A discute — implementá-lo de fato exigiria o ADR descrito lá. Isso é a válvula de escape funcionando, não uma contradição: a receita ensina a mecânica, e a decisão de mudar o modelo de estados passa por registro prévio.

```mermaid
sequenceDiagram
  participant OA as Order.aggregate
  participant OH as CancelOrderHandler
  participant OB as MessageOutbox (orders)
  participant W as OutboxWorkerService
  participant MQ as tap-eda.events
  participant IC as Consumer (inventory)
  participant IH as Handler (inventory)
  OA->>OH: apply(OrderCancelledEvent)
  OH->>OB: publishFrom() — event store + outbox na mesma TX
  W->>MQ: publish(routingKey, envelope)
  MQ->>IC: fila inventory.order.cancelled
  IC->>IH: CommandBus.execute(cmd com inboundEventId)
  IH->>IH: tryMarkProcessed(eventId) + estado + publishFrom
```

### Lado produtor (`order`)

1. **Routing key** em `repos/order/src/domain/events/routing-keys.ts`.
2. **Payload** em `repos/order/src/domain/events/order-cancelled.payload.ts`. É o contrato público entre os serviços: só tipos serializáveis, sem `Date`, sem VOs, sem `undefined`.
3. **Evento** em `repos/order/src/domain/events/order-cancelled.event.ts` (ver Receita A).
4. **Emissão no agregado** via `this.apply(...)` (ver Receita A, passo 4).
5. **Handler** `@Transactional()` que carrega o agregado, muda o estado, salva e chama `publishFrom` (ver Receita B).

### Lado consumidor (`inventory`)

6. **Redeclarar a routing key** em `repos/inventory/src/domain/events/routing-keys.ts`. Cada serviço declara as chaves que conhece — inclusive as que só consome. É por isso que `ORDER_INVENTORY_RESERVATION_REQUESTED_ROUTING_KEY` existe nos dois lados.

```ts
export const ORDER_CANCELLED_ROUTING_KEY = 'order.cancelled';
```

7. **Declarar o tipo do payload consumido** em `repos/inventory/src/domain/events/order-cancelled.payload.ts`. É uma cópia estrutural deliberada: eventos de integração não compartilham tipos entre serviços, para que o consumidor possa evoluir independentemente. (Compartilhamento de tipos só acontece no caminho gRPC síncrono, via `@tap/contracts`.)

8. **Consumer fino** em `repos/inventory/src/application/order/order-cancelled.consumer.ts`:

```ts
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import {
  PoisonMessageError,
  RabbitmqService,
} from '@tap/kernel/infrastructure';
import type { OrderCancelledPayload } from 'src/domain/events/order-cancelled.payload';
import { ORDER_CANCELLED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { ReleaseInventoryOnOrderCancelledCommand } from '../inventory/commands/release-inventory-on-order-cancelled.handler';

const QUEUE = 'inventory.order.cancelled';

@Injectable()
export class OrderCancelledConsumer implements OnModuleInit {
  private readonly logger = new Logger(OrderCancelledConsumer.name);

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [ORDER_CANCELLED_ROUTING_KEY],
      async (msg) => {
        const envelope = parseDomainEventEnvelope<OrderCancelledPayload>(msg);
        if (!envelope || envelope.eventType !== ORDER_CANCELLED_ROUTING_KEY) {
          throw new PoisonMessageError('Invalid order.cancelled envelope');
        }
        await this.commandBus.execute(
          new ReleaseInventoryOnOrderCancelledCommand(
            envelope.payload.orderId,
            envelope.payload.reason,   // dado do payload que o efeito precisa
            envelope.correlationId,
            envelope.eventId,          // causationId
            envelope.eventId,          // inboundEventId (dedupe)
          ),
        );
      },
    );
  }
}
```

Nome da fila: `<serviço>.<routing-key>`. Uma fila por par (serviço, evento) — nunca compartilhada. Envelope inválido → `PoisonMessageError` → DLQ sem retry. Erro transitório no handler → cadeia de retry do kernel (`default` ou `fast` via `options.retryPolicy`).

**Um command por evento consumido.** É tentador reaproveitar um handler existente que já faz o efeito colateral desejado (aqui, `ReleaseInventoryCommand`, disparado por `order.inventory-release-requested`), mas o handler grava o `eventType` do dedupe e o handler antigo tem o dele fixo. Se a reutilização for mesmo desejável, o `eventType` inbound precisa **viajar no comando** em vez de ser constante no handler — e essa mudança de assinatura vale para todos os chamadores.

9. **Handler com dedupe** em `repos/inventory/src/application/inventory/commands/release-inventory-on-order-cancelled.handler.ts` — a entrega é at-least-once, então o handler precisa ser idempotente por `eventId`. O dedupe roda **dentro** da `@Transactional()`, na mesma unidade de trabalho do efeito colateral:

```ts
@Transactional()
async execute(
  command: ReleaseInventoryOnOrderCancelledCommand,
): Promise<ReleaseInventoryResult> {
  if (command.inboundEventId) {
    const isNew = await this.processedInbound.tryMarkProcessed(
      command.inboundEventId,
      ORDER_CANCELLED_ROUTING_KEY,
    );
    if (!isNew) {
      // Reentrega: devolve o estado atual, sem efeito colateral e sem publicar.
      const existing = await this.reservationRepository.findByOrderId(
        new Id(command.orderId),
      );
      return {
        reservationId: existing?.id.toJSON() ?? '',
        correlationId: command.correlationId,
      };
    }
  }
  // ... carrega agregado, muda estado, salva, publishFrom(...)
}
```

O nome do arquivo segue `<verbo>-<entidade>-on-<fato-consumido>.handler.ts` quando o mesmo efeito é disparado por mais de um evento (compare com `advance-saga-on-inventory-reserved.handler.ts` no `order`).

No `order`, os handlers de saga extraem esse bloco para o helper local `src/application/saga/inbound-dedupe.ts`, que devolve um `SagaStepResult` com `publishedCount: 0`. O formato do retorno é uma convenção **por serviço** — o que o kernel exige é só que não haja efeito colateral nem publicação na reentrega.

**Decida explicitamente o que fazer quando o agregado não existe ou recusa a transição.** Um `throw` genérico sobe até o consumer e o kernel entra na cadeia de retry; esgotadas as tentativas, a mensagem vai para a DLQ. Use `PoisonMessageError` só para mensagens estruturalmente inválidas (nunca vão mudar com retry). Para um caso legítimo e esperado (cancelar um pedido que ainda não reservou nada), prefira um no-op logado a uma exceção.

10. **Registrar no módulo do serviço consumidor**: o consumer e o handler entram em `providers` (ver `repos/inventory/src/application/inventory/inventory.module.ts`, que também liga `ProcessedInboundEventRepository` ao adapter do kernel via `useExisting`).

11. **Atualizar o catálogo** [`docs/servicos-e-eventos.md`](../../../docs/servicos-e-eventos.md): tabela de eventos, matriz produtor → consumidor e diagramas de fluxo. É a referência autoritativa do fluxo e não se atualiza sozinha.

12. **Verificar quais filas existentes passam a receber mensagem a mais.** Se o novo fato reusa um evento que já é consumido em outro lugar (aqui, `inventory.released` volta a cair na fila `order.saga.inventory.released`), confirme que o agregado do outro lado ignora a transição fora de contexto — `Order.onInventoryReleased()` só age quando `sagaStep === AWAITING_RELEASE`. Um evento novo pode quebrar um consumidor antigo sem tocar em nenhuma linha do código dele.

### O que **não** criar

- ❌ Nenhuma alteração em `PrismaDomainEventStore`, `PrismaOutbox`, `OutboxWorkerService` ou `RabbitmqService` — são genéricos e vivem no kernel.
- ❌ Nenhuma tabela nova. `MessageOutbox`, `<Aggregate>DomainEvent` e `ProcessedInboundEvent` já existem em cada schema.
- ❌ Nenhum binding, exchange ou fila declarados à mão: `rabbitmq.subscribe(queue, routingKeys, handler)` faz assert de fila e binding.
- ❌ Nenhum `rabbitmq.publish(...)` no lado produtor. Publicar é trabalho exclusivo do outbox worker.
- ❌ Nenhum arquivo em `src/**/@shared/` do serviço.
- ❌ Nenhuma entrada no `.proto`: eventos de integração são assíncronos e viajam como JSON no envelope. `@tap/contracts` é só para o gRPC síncrono (`api-gateway` ↔ `order` / `auth` / `payment`).

---

## Receita D — Adicionar um novo agregado

### 1. Domínio

- `src/domain/model/<agg>.aggregate.ts` — estender `AggregateRoot` de `@tap/kernel/domain`, com `create(...)`, `fromJSON(...)`, `pullDomainEvents()`, `toJSON()`.
- `src/domain/model/<agg>-status.enum.ts`.
- `src/domain/repositories/<agg>.repository.ts` — classe `abstract` (serve como token de DI) com `save`/`update`/`findById`.
- Eventos em `src/domain/events/<agg>-*.event.ts` + `*.payload.ts` + routing keys.

### 2. Prisma

- Adicionar `model <Agg>` em `prisma/schema.prisma` (seguir o padrão de `Order`: `id String @id @default(uuid())`, timestamps, enum).
- `bun run --cwd repos/<serviço> prisma migrate dev --name add-<agg>`.

### 3. Infra

- `src/infrastructure/repositories/<agg>.mapper.ts` (`toPersistence`, `toDomain`).
- `src/infrastructure/repositories/<agg>-prisma.repository.ts` estendendo a porta e usando `TransactionHost`.
- Registrar em `InfrastructureModule`, ao lado dos adapters do kernel que já estão lá:

```ts
providers: [
  { provide: DOMAIN_EVENT_DELEGATE, useValue: 'orderDomainEvent' },
  OrderPrismaRepository,
  PrismaDomainEventStore,          // @tap/kernel/infrastructure
  PrismaOutbox,                    // @tap/kernel/infrastructure
  PrismaProcessedInboundEventRepository,
  { provide: OrderRepository, useExisting: OrderPrismaRepository },
  { provide: DomainEventStore, useExisting: PrismaDomainEventStore },
  { provide: Outbox, useExisting: PrismaOutbox },
  {
    provide: ProcessedInboundEventRepository,
    useExisting: PrismaProcessedInboundEventRepository,
  },
],
```

### 4. Aplicação

- `src/application/<contexto>/<contexto>.module.ts` (mesmo template de `order.module.ts`: `imports: [CqrsModule, InfrastructureModule]`, `DomainEventPublisher` em `providers`).
- Command handler(s), DTOs, factory.
- Registrar o módulo em `ApplicationModule`.

### 5. Entrypoint

- Resolver em `src/infrastructure/entrypoint/<contexto>.resolver.ts`.
- Adicionar o provider em `EntrypointModule`.

---

## Receita E — Expor uma Query GraphQL de leitura

Simples (sem CQRS), lê direto do Prisma.

1. DTO em `application/<contexto>/dto/<nome>.model.ts` (`@ObjectType`).
2. Resolver em `infrastructure/entrypoint/<nome>.resolver.ts` com `constructor(private readonly prisma: PrismaService)` (`PrismaService` vem de `@tap/kernel/infrastructure`) e método `@Query(() => [Model])`.
3. Registrar no `EntrypointModule`.

Se a query cruzar agregados ou exigir projeção complexa, considerar um read-model dedicado (ainda não usado neste repo — registrar um ADR em `docs/adr/` antes de criar).

---

## Receita F — Encadear eventos (propagar `correlationId` / `causationId`)

Aplicável quando um consumer recebe um evento e precisa emitir outro como reação — é o caso de todos os handlers de saga do `order`.

```ts
await this.domainEventPublisher.publishFrom(order, {
  producer: PRODUCER,
  correlationId: command.correlationId, // veio do envelope de entrada
  causationId: command.causationId,     // eventId do evento que causou este
});
```

O `correlationId` **nunca** é regerado quando a operação nasce de um evento externo: ele é a chave que amarra o fluxo inteiro e alimenta a query `eventTimeline(correlationId)`.

---

## Receita G — Escrever testes

- **Agregado**: teste puro, sem Nest e sem mocks de infra. Referência: `src/domain/model/order.aggregate.spec.ts`. Verifique invariantes (`throw`) e os eventos drenados por `pullDomainEvents()`.
- **Handler**: mockar a porta do repositório, o `DomainEventPublisher` e o `ProcessedInboundEventRepository`, e chamar `execute` direto na instância. O caso de dedupe — segundo `execute` com o mesmo `inboundEventId` não produz efeito colateral nem publica — é o teste que vale a pena. Note que `@Transactional()` é resolvido pelo CLS em runtime: instanciar o handler fora do contexto Nest funciona porque o decorator só delega ao `TransactionHost` quando há transação ativa, mas se o seu handler tocar `txHost.tx` diretamente será preciso montar o `ClsModule` no teste.
- **Outbox worker / event store / envelope**: **não** teste por serviço. Vivem no kernel e já têm cobertura em `repos/kernel/src/infrastructure/outbox/outbox-worker.service.spec.ts` (sucesso, falha de publish incrementando `attempts`, falha de update pós-publish com retry inline). Se o comportamento precisa mudar, mude no kernel.

Rodar: `bun run --cwd repos/<serviço> test`, ou `bun run test` na raiz para todos os membros.

---

## Checklist final (antes de commitar qualquer coisa nova)

- [ ] Nenhum arquivo novo duplicando o kernel (`src/**/@shared/`, outbox, rabbitmq, event store, dedupe).
- [ ] Nenhum import de framework/Prisma em `src/domain/**`; primitivas vêm de `@tap/kernel/domain`.
- [ ] `@Transactional()` presente em todo handler que escreve.
- [ ] Handler que consome evento externo faz dedupe por `inboundEventId` dentro da transação.
- [ ] `PRODUCER = '<serviço>-service'` usado no `publishFrom`.
- [ ] `correlationId` propagado do envelope; `causationId` = `eventId` do evento causador.
- [ ] Evento: `EVENT_TYPE === routingKey` e `EVENT_VERSION` definido.
- [ ] Payload só com JSON-friendly (sem `Date`, sem VOs).
- [ ] Repositório retorna agregado, nunca tipo Prisma.
- [ ] `{ provide: XRepository, useExisting: XPrismaRepository }` em `InfrastructureModule`.
- [ ] `pullDomainEvents()` é o único caminho para drenar eventos do agregado.
- [ ] DTOs GraphQL em `application/`; resolvers em `infrastructure/entrypoint/`.
- [ ] `repos/contracts/src/generated/**` não foi editado à mão.
- [ ] Evento novo? [`docs/servicos-e-eventos.md`](../../../docs/servicos-e-eventos.md) atualizado (tabela, matriz produtor → consumidor, diagramas).
- [ ] Nenhuma fila existente passou a receber um evento que o consumidor dela não sabe ignorar.
- [ ] `bun run lint`, `bun run typecheck` e `bun run build` passam na raiz.
- [ ] `prisma/schema.prisma` alterado? Migration gerada e committed.
- [ ] Desvio de convenção? Registrado no docset (padrão de código) ou em [`docs/adr/`](../../../docs/adr/README.md) (decisão arquitetural) **antes** do código.
