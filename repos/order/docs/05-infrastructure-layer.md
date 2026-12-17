# 05 — Camada de Infraestrutura

## Responsabilidade

Implementar as **portas** declaradas no domínio. Abrigar adapters técnicos (Prisma, RabbitMQ) e os **entrypoints** (resolvers GraphQL).

## Ligação porta ↔ adapter (`infrastructure.module.ts`)

```1:31:repos/order/src/infrastructure/infrastructure.module.ts
import { Module } from '@nestjs/common';
import { DomainEventStore } from 'src/domain/events/domain-event.store';
import { Outbox } from 'src/domain/outbox/outbox';
import { OrderRepository } from 'src/domain/repositories/order.repository';
import { PrismaDomainEventStore } from './events/prisma-domain-event.store';
import { OutboxModule } from './outbox/outbox.module';
import { PrismaOutbox } from './outbox/prisma-outbox';
import { PrismaModule } from './prisma/prisma.module';
import { RabbitmqModule } from './rabbitmq/rabbitmq.module';
import { OrderPrismaRepository } from './repositories/order-prisma.repository';

@Module({
  imports: [PrismaModule, RabbitmqModule, OutboxModule],
  providers: [
    OrderPrismaRepository,
    PrismaDomainEventStore,
    PrismaOutbox,
    { provide: OrderRepository, useExisting: OrderPrismaRepository },
    { provide: DomainEventStore, useExisting: PrismaDomainEventStore },
    { provide: Outbox, useExisting: PrismaOutbox },
  ],
  exports: [
    PrismaModule,
    RabbitmqModule,
    OrderRepository,
    DomainEventStore,
    Outbox,
  ],
})
export class InfrastructureModule {}
```

Padrão: registrar a implementação concreta como provider e usar `useExisting` para apontar o contrato abstrato à mesma instância. Isso preserva injeção por construtor sem strings nem `@Inject`.

## Prisma

### `PrismaService`

- `@Injectable()` com ciclo `OnModuleInit`/`OnModuleDestroy`.
- Usa `@prisma/adapter-pg` (driver adapter). `DATABASE_URL` é obrigatório (carregado via `dotenv/config` no `main.ts`).
- Expõe `readonly client: PrismaClient`.
- Queries de leitura podem usar o client fora do `TransactionHost` (ver `OutboxEventTimeline` no kernel, que alimenta `eventTimeline`). Escritas passam pelo `TransactionHost`.

### `PrismaModule`

- `@Global()` — disponível em toda a aplicação.
- Provê `PrismaService` **e** `PrismaClient` (via factory que extrai `prisma.client`). Isso permite que `OutboxWorkerService` receba `PrismaClient` direto por construtor.

### Transações com CLS

- `ClsModule.forRoot(...)` com `ClsPluginTransactional` + `TransactionalAdapterPrisma` é configurado no `AppModule`.
- `prismaInjectionToken: PrismaClient` + `sqlFlavor: 'postgresql'`.
- Adapters dentro de `@Transactional()` usam `TransactionHost<TransactionalAdapterPrisma>` e acessam a tx via `this.txHost.tx`.

Template de repositório Prisma:

```ts
@Injectable()
export class OrderPrismaRepository extends OrderRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async save(order: Order) {
    const created = await this.txHost.tx.order.create({
      data: OrderMapper.toPersistence(order),
    });
    return { createdAt: created.createdAt };
  }
  // ...
}
```

### Mappers

- `infrastructure/repositories/<aggregate>.mapper.ts` com duas funções estáticas:
  - `toPersistence(aggregate) -> Prisma.XCreateInput` (ou `UpdateInput`).
  - `toDomain(row) -> Aggregate` (usando `Aggregate.fromJSON(...)`).
- Conversões de tipo (`String(shopId)`, `parseInt`) vivem aqui — nunca no domínio.

## Event Store (`infrastructure/events/prisma-domain-event.store.ts`)

- Implementa `DomainEventStore` usando o model `OrderDomainEvent` (por ora).
- `append` insere com o `eventId` vindo do domínio (reuso obrigatório).
- `nextVersion(aggregateType, aggregateId)` filtra pelos dois identificadores, faz `findFirst` por `aggregateVersion desc` e soma 1. A unicidade canônica é garantida pela constraint `(aggregateType, aggregateId, aggregateVersion)` no Prisma — se duas escritas concorrentes tentarem a mesma versão, uma falha e é retentada. Schemas com um único tipo de aggregate podem manter a constraint equivalente `(aggregateId, aggregateVersion)`.
- **Nota arquitetural:** o model está acoplado à tabela `OrderDomainEvent` com FK para `Order`. A promoção para um `DomainEventLog` genérico é prevista; quando acontecer, só muda o delegate Prisma aqui — o contrato `DomainEventStore` e o publisher **não** mudam.

## Outbox

### `PrismaOutbox` (adapter do contrato `Outbox`)

- Insere na tabela `MessageOutbox` dentro da mesma tx (via `txHost.tx`).
- Conecta a linha ao `OrderDomainEvent` por `domainEventId` quando existe. Isso permite rastreabilidade stream ↔ mensagem.

### `OutboxWorkerService`

- `@Injectable()` com `OnApplicationBootstrap` + `OnModuleDestroy`.
- Loop via `setInterval` — polling da tabela em status `PENDING`, ordenado por `createdAt asc`, `take` configurável.
- Variáveis de ambiente (com defaults):
  - `OUTBOX_WORKER_ENABLED` (default `true`)
  - `OUTBOX_POLL_MS` (default `1000`)
  - `OUTBOX_BATCH_SIZE` (default `50`)
  - `OUTBOX_MAX_ATTEMPTS` (default `10`)
  - `OUTBOX_SHUTDOWN_DRAIN_MS` (default `5000`)
  - `OUTBOX_POST_PUBLISH_BACKOFF_MS` (default `100,500,2000` — csv)

### Semântica at-least-once (crítico)

A lógica de publicação respeita três invariantes:

1. **Falha ao publicar no broker:** incrementa `attempts`, grava `lastError`. Se `attempts >= maxAttempts` → `status = FAILED`. Caso contrário permanece `PENDING`.
2. **Publicou no broker mas falhou ao marcar `PUBLISHED`:** tenta retry inline com backoff (`postPublishBackoffMs`). Se todos falharem, desiste silenciosamente — **sem** incrementar `attempts` (envio foi bem-sucedido). O ciclo seguinte vai re-publicar. Consumidor **precisa deduplicar por `eventId`**.
3. **Shutdown gracioso:** drena a iteração em curso por até `shutdownDrainMs`, evitando matar uma iteração que acabou de publicar mas ainda não atualizou o status.

```18:24:repos/kernel/src/infrastructure/outbox/outbox-worker.service.ts
/**
 * Lê mensagens PENDING na tabela MessageOutbox e publica no exchange topic.
 *
 * Semântica assumida: at-least-once. Se a publicação no broker tiver sucesso
 * mas a actualização do estado em BD falhar, a mensagem será re-publicada no
 * próximo ciclo — espera-se que o consumidor deduplique por `eventId`.
 */
```

## RabbitMQ

### `RabbitmqService`

- Exchange principal: `tap-eda.events` (`topic`, `durable`).
- Topologia de retry/DLQ (declarada no kernel):
  - DLX `tap-eda.dlx` (fanout) + fila terminal `tap-eda.dlq` (durable, sem TTL).
  - Filas de trabalho com `x-dead-letter-exchange: tap-eda.dlx`.
  - Filas de retry por delay (`tap-eda.retry.<D>ms`) com TTL; ao expirar, voltam à fila de origem via **default exchange** (routing key = nome da fila de origem), sem re-publicar no exchange principal.
- Conexão via `amqp-connection-manager` (reconexão automática).
- Métodos:
  - `publish(routingKey, message)` — usado pelo **worker**, ninguém mais.
  - `subscribe(queue, routingKeys[], handler, options?)` — usado pelos consumers finos. `options.retryPolicy` é `'default'` | `'fast'` | `false` (default `'default'`).
  - `dlqDepth()` — profundidade da DLQ para o health check.
- Mensagens sempre JSON (`Buffer.from(JSON.stringify(...))`, `contentType: application/json`).
- Classificação de falha no consumo:
  - **Poison** (`PoisonMessageError` ou JSON inválido) → `nack(requeue=false)` → DLQ via DLX da fila. Sem retry.
  - **Transitório** (qualquer outra exceção) → republica na fila de retry do nível, `ack` da original. Header `x-tap-attempt` conta tentativas. Esgotado o limite → publica na DLX com `x-tap-dlq-reason: retries-exhausted` e `ack`.
  - **`retryPolicy: false`** (fila efêmera do `realtime`) → `ack` + log; não declara DLX na fila.
- Env: `CONSUMER_RETRY_ENABLED`, `CONSUMER_RETRY_DELAYS_MS` (default `5000,30000,300000`), `CONSUMER_RETRY_DELAYS_MS_FAST` (default `1000,5000,15000`). Tentativas = `delays.length + 1`.
- Migração de filas: argumentos são imutáveis. Em dev, `bun run dev:down && bun run dev:up` (RabbitMQ sem volume). Em ambiente persistente: parar consumidores, `rabbitmqctl delete_queue <nome>`, subir de novo. O kernel loga mensagem acionável em `PRECONDITION_FAILED` (406).

No `order`, os sete consumers da saga vivem em `application/saga/consumers/`; em `payment` e `inventory`, em `application/<contexto-consumido>/`. Caminho de pagamento (`payment.order.payment-requested`, `order.saga.payment.approved`, `order.saga.payment.failed`) usa `retryPolicy: 'fast'`.

Replay manual a partir da DLQ: [`docs/recipes/replay-da-dlq.md`](../../../docs/recipes/replay-da-dlq.md).

## Entrypoints (`infrastructure/entrypoint/`)

### gRPC (integração BFF)

- `OrderGrpcController` expõe `tap.order.v1.OrderService` na porta `ORDER_GRPC_URL` (padrão `:50052`).
- Mesmo padrão dos resolvers GraphQL: delega a `CommandBus` / `QueryBus`.
- Contrato em `repos/contracts/proto/order/v1/order.proto`.
- `GrpcExceptionFilter` traduz `BadRequestException` / `NotFoundException` para status gRPC.

### Resolvers GraphQL

- `@Resolver()` sem decoradores extras.
- Mutations disparam `CommandBus.execute(new XxxCommand(input))`. **Nunca** chamar o handler direto.
- Queries delegam ao `QueryBus` (ex.: `eventTimeline` via `EventTimelineQuery`).
- Descrições via `description:` em cada `@Mutation` / `@Query` / `@Field`.
- DTOs (`@InputType`, `@ObjectType`) ficam em `application/<contexto>/dto/` (regra da camada — a fronteira é o resolver).

### Schema GraphQL

- `autoSchemaFile: 'src/schema.gql'` com `sortSchema: true`. O arquivo é committed para auditoria do contrato público.
- Enums do Prisma reutilizados no GraphQL via `registerEnumType(OrderStatus, { name: 'OrderStatus' })` (feito uma vez, no `.model.ts` que usa primeiro).

## Health & Bootstrap

- `HealthResolver` expõe `Query { health }` com `status` (`ok` | `degraded`), `dependencies` (`rabbitmq`, `postgres`), `uptimeSeconds`, `checkedAt` e `dlqDepth` (profundidade da fila `tap-eda.dlq`, ou `null` se indisponível).
- `main.ts` configura CORS, carrega `dotenv/config` e escuta na porta do serviço (`PORT`).
