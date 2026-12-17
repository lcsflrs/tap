# 01 — Visão Arquitetural

## Contexto

`order` é o write-model de entrada e o **orquestrador da saga** do sistema `tap-eda`. Ele:

1. Recebe comandos via gRPC (do `api-gateway`, que é BFF puro) e via GraphQL (`:4002`, para debug e health poll).
2. Persiste agregados em PostgreSQL.
3. Grava eventos de domínio em um **event store** append-only.
4. Enfileira envelopes de integração na **outbox transacional**.
5. Um worker despacha a outbox para o RabbitMQ (exchange topic `tap-eda.events`) de forma assíncrona.
6. Consome os fatos emitidos por `payment` e `inventory` e avança (ou compensa) a saga.

Os passos 2–5 são idênticos em `payment` e `inventory`; só o passo 6 é exclusivo do orquestrador. O `realtime` consome os eventos para fan-out, sem persistir nada.

## Estilos arquiteturais combinados

| Estilo | Onde aparece |
|---|---|
| **DDD tático** | `domain/` contém `AggregateRoot`, `Entity`, `ValueObject`, `DomainEvent`, `Repository` (contratos). Sem nenhuma dependência de framework. |
| **Hexagonal / Ports & Adapters** | Portas = classes `abstract` em `domain/` (ex.: `OrderRepository`, `DomainEventStore`, `Outbox`). Adapters = implementações em `infrastructure/` (Prisma, RabbitMQ). A injeção usa `{ provide: OrderRepository, useExisting: OrderPrismaRepository }`. |
| **CQRS** | Write-side usa `@nestjs/cqrs` (`CommandBus`, `ICommandHandler`). Não há separação de read models dedicados — queries GraphQL lêem direto do Prisma em `infrastructure/entrypoint/`. |
| **Event-Driven Architecture** | Agregados emitem `DomainEvent`s (`this.apply(...)`). Eventos viram envelopes de integração publicados em RabbitMQ. |
| **Transactional Outbox** | Na mesma transação do `save` do agregado, são escritos: (a) linha no event store (`OrderDomainEvent`) e (b) linha na outbox (`MessageOutbox`) com status `PENDING`. Um worker faz o despacho. |
| **Event Sourcing "leve"** | Existe stream append-only (`OrderDomainEvent`) usado para auditoria/replay — mas o estado é persistido também no formato tradicional (`Order` + `OrderItem`). O repositório lê o estado tradicional, não o stream. |

## Diagrama lógico

```
┌──────────────────── order ──────────────────────┐
│                                                  │
│  [GraphQL Resolver]  (infrastructure/entrypoint) │
│           │                                      │
│           │ CommandBus.execute                   │
│           ▼                                      │
│  [Command Handler]   (application/order)         │
│   @Transactional()                               │
│     ├── Factory builds Aggregate                 │
│     ├── Aggregate.create() → apply(DomainEvent)  │
│     ├── OrderRepository.save()                   │
│     └── DomainEventPublisher.publishFrom()       │
│           │                                      │
│           ▼                                      │
│  ┌─────────────── Mesma transação Postgres ─┐   │
│  │  Order / OrderItem  (state)              │   │
│  │  OrderDomainEvent   (stream append-only) │   │
│  │  MessageOutbox      (status=PENDING)     │   │
│  └───────────────────────────────────────────┘  │
│                                                  │
│  [OutboxWorkerService]  (loop setInterval)       │
│   PENDING ── publish ──► RabbitMQ (topic)        │
│           ── update ───► PUBLISHED/FAILED        │
└──────────────────────────────────────────────────┘
                           │
                           ▼
          exchange `tap-eda.events` (durable)
                           │
      ┌────────────────────┼────────────────────┐
      ▼                    ▼                    ▼
  payment              inventory            notification
```

## Decisões canônicas (não mudar sem justificar em docs)

1. **O comando sempre roda dentro de `@Transactional()`.** O adapter `@nestjs-cls/transactional-adapter-prisma` propaga a mesma tx para repositórios, event store e outbox.
2. **Agregados emitem eventos via `this.apply(evento)` dentro de métodos estáticos de fábrica ou métodos de negócio.** O handler nunca cria eventos manualmente.
3. **Quem decide publicar é o handler**, chamando `domainEventPublisher.publishFrom(aggregate, { producer })`. O publisher calcula `aggregateVersion`, grava no event store e enfileira envelope.
4. **O `eventId` do `DomainEvent` é reutilizado no envelope da outbox.** Isso amarra stream ↔ mensagem publicada e permite dedupe no consumidor.
5. **Valores monetários em centavos (`Cents`)**; identificadores envelopados em `Id`.
6. **Não publicar direto no broker a partir do handler.** Sempre passar pela outbox. A única classe que fala com RabbitMQ no write-path é o `OutboxWorkerService`.
7. **Correlation ID é gerado uma vez por fluxo** no publisher (ou recebido do consumidor), retornado ao cliente e propagado em todos os eventos subsequentes daquele fluxo.
8. **Read-path simples:** queries GraphQL podem ler direto do Prisma, sem passar pelo CQRS (ex.: `eventTimeline` em payment e inventory, pelo `OutboxEventTimelineResolver` do kernel; o order passa pelo `QueryBus`).

## Stack (versões relevantes)

- `@nestjs/core`, `@nestjs/common` 11.x
- `@nestjs/cqrs` 11.x
- `@nestjs/graphql` + `@nestjs/apollo` 13.x (schema-first desativado; usa `autoSchemaFile`)
- `prisma` 7.x com `@prisma/adapter-pg` e `preview feature` do `prisma-client` gerador (output em `generated/prisma/`)
- `nestjs-cls` 6.x + `@nestjs-cls/transactional` 3.x + `@nestjs-cls/transactional-adapter-prisma` 1.x
- `amqp-connection-manager` 5.x (reconnection automático)
- TypeScript 5.x, ESLint 9, Prettier 3
