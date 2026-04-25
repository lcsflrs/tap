# 05 — Camada de Infraestrutura

## Responsabilidade

Implementar as **portas** declaradas no domínio. Abrigar adapters técnicos (Prisma, RabbitMQ) e os **entrypoints** (resolvers GraphQL).

## Ligação porta ↔ adapter (`infrastructure.module.ts`)

```1:31:repos/api-gateway/src/infrastructure/infrastructure.module.ts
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
- Queries de leitura podem usar `prisma.client` direto em resolvers (ver `EventTimelineResolver`). Escritas passam pelo `TransactionHost`.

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
- `nextVersion(aggregateId)` faz `findFirst` por `aggregateVersion desc` e soma 1. A unicidade é garantida pela constraint `(aggregateId, aggregateVersion)` no Prisma — se duas escritas concorrentes tentarem a mesma versão, uma falha e é retentada.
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

```18:24:repos/api-gateway/src/infrastructure/outbox/outbox-worker.service.ts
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

- Exchange único: `tap-eda.events` (`topic`, `durable`).
- Conexão via `amqp-connection-manager` (reconexão automática).
- Métodos:
  - `publish(routingKey, message)` — usado pelo **worker**, ninguém mais.
  - `subscribe(queue, routingKeys[], handler)` — usado por consumers internos (se houver). No `api-gateway` atual não há subscribers no write-path, mas a API existe.
- Mensagens sempre JSON (`Buffer.from(JSON.stringify(...))`, `contentType: application/json`).
- `nack(msg, false, false)` em erro = drop; o padrão de retry/DLQ deve ser implementado por serviço consumidor (não é responsabilidade do publisher).

## Entrypoints (`infrastructure/entrypoint/`)

### Resolvers GraphQL

- `@Resolver()` sem decoradores extras.
- Mutations disparam `CommandBus.execute(new XxxCommand(input))`. **Nunca** chamar o handler direto.
- Queries podem ler do Prisma direto para casos simples (ex.: `eventTimeline`).
- Descrições via `description:` em cada `@Mutation` / `@Query` / `@Field`.
- DTOs (`@InputType`, `@ObjectType`) ficam em `application/<contexto>/dto/` (regra da camada — a fronteira é o resolver).

### Schema GraphQL

- `autoSchemaFile: 'src/schema.gql'` com `sortSchema: true`. O arquivo é committed para auditoria do contrato público.
- Enums do Prisma reutilizados no GraphQL via `registerEnumType(OrderStatus, { name: 'OrderStatus' })` (feito uma vez, no `.model.ts` que usa primeiro).

## Health & Bootstrap

- `HealthResolver` expõe `Query { health: String }` retornando `'ok'`. Usado por probes externos.
- `main.ts` configura CORS restrito a `localhost`/`127.0.0.1` (regex), carrega `dotenv/config` e escuta em `4001`.
