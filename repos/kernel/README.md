# `@tap/kernel`

Pacote compartilhado com o scaffolding EDA canônico dos serviços de write-model (`order`, `payment`, `inventory`) e subset consumido pelo `realtime`.

## O que entra

- **domain/** — value objects (`Id`, `Cents`), `AggregateRoot`, portas (`DomainEventStore`, `Outbox`, `ProcessedInboundEventRepository`), `DomainEvent`
- **application/** — envelope de integração (`buildDomainEventEnvelope`, `parseDomainEventEnvelope`), `DomainEventPublisher` e o DTO `EventLogEntry` da query `eventTimeline`
- **infrastructure/** — adapters Prisma (outbox, event store, dedupe), `OutboxEventTimeline` (leitura do outbox por `correlationId`) e seu `OutboxEventTimelineResolver`, `OutboxWorkerService`, `RabbitmqService`, `PrismaModule`, `AllExceptionsFilter`

## O que **não** entra

- Agregados, entidades de domínio, enums de contexto
- `routing-keys.ts` — cada serviço declara as chaves que conhece
- `*.event.ts` / `*.payload.ts` específicos de contexto
- Handlers CQRS, consumers, saga
- `@core/main.ts`, `app.module.ts`, entrypoints GraphQL/gRPC. Exceção: o `OutboxEventTimelineResolver`, idêntico em todo serviço que o usa (payment, inventory); o order mantém resolver próprio, via `QueryBus`

## Uso

```typescript
import { Id, Cents } from '@tap/kernel/domain';
import { DomainEventPublisher, parseDomainEventEnvelope } from '@tap/kernel/application';
import {
  PrismaModule,
  extractSchemaFromUrl,
  DOMAIN_EVENT_DELEGATE,
  RabbitmqModule,
  OutboxModule,
} from '@tap/kernel/infrastructure';
```

Cada serviço registra seu `PrismaClient` gerado via `PrismaModule.forRoot()` e informa o delegate do event store:

```typescript
PrismaModule.forRoot({
  connectionString: process.env.DATABASE_URL!,
  schema: extractSchemaFromUrl(process.env.DATABASE_URL!),
  Client: PrismaClient, // de generated/prisma/client do serviço
}),
{ provide: DOMAIN_EVENT_DELEGATE, useValue: 'orderDomainEvent' },
```

## Build

O kernel é compilado para `dist/` antes dos serviços Nest (`bun run build` na raiz executa kernel primeiro). Não consumir fonte diretamente.

## Trade-off

Um kernel compartilhado acopla a evolução dos três write-models. Num monorepo com deploy em lockstep, o ganho em consistência supera o custo. Ver ADR (US-09) se os serviços forem versionados independentemente no futuro.
