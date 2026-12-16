# `realtime` — fan-out de eventos via GraphQL Subscriptions

> **Diverge do padrão write-model do `order`/`payment`/`inventory`.** Não tem
> banco, não tem CQRS, não tem outbox. Usa `RabbitMQ → PubSub → Subscription`
> e nada mais. As regras inegociáveis em `AGENTS.md` que se aplicam só ao
> write-path **não** se aplicam aqui.

## Papel no sistema

`realtime` é um **read-only fan-out service** com duas responsabilidades:

1. **Fluxo de eventos** — consome todo evento publicado no exchange
   `tap-eda.events` e empurra para clientes via GraphQL Subscription
   `domainEvents`.
2. **Health watcher** — faz poll do `health` query de cada serviço do
   monorepo a intervalo regular, mantém um snapshot consolidado e
   expõe via `query servicesHealth` + `subscription serviceHealthChanged`.

O webclient (e qualquer outro consumer humano) abre **uma única**
conexão WS com o `realtime` para acompanhar fluxos vivos e o status
dos serviços. Nenhum desses dois caminhos passa pelo `api-gateway` —
ele continua sendo só BFF de **commands/queries transacionais**.

```
tap-eda.events (topic, durable)             order/payment/inventory/api-gateway
       │  (binding "#")                              ▲  health (HTTP poll)
       ▼                                             │
┌──── realtime (porta 4005) ────────────────────────────┐
│  DomainEventConsumer        HealthPollerService       │
│      │                            │                   │
│      ▼                            ▼                   │
│  EventStreamService          ServicesHealthService    │
│  (PubSub)                    (Map + PubSub)           │
│      │                            │                   │
│      ▼                            ▼                   │
│  DomainEventResolver         ServicesHealthResolver   │
│   @Subscription               @Query + @Subscription  │
└──────┼────────────────────────────┼───────────────────┘
       ▼                            ▼
       └─────── webclient (graphql-ws) ──────┘
```

## Decisões canônicas

1. **Transport:** `graphql-ws` (única especificação suportada). O legado
   `subscriptions-transport-ws` está deprecado e não vai entrar.
2. **Fan-out interno:** `graphql-subscriptions` `PubSub` em memória. Suficiente
   para single-instance. Para multi-instância, trocar por
   `graphql-redis-subscriptions` (ou Kafka) sem mudar o contrato GraphQL.
3. **Fila do consumer:** uma fila por instância, nome `realtime.events.<uuid>`,
   `autoDelete: true`, `durable: false`, binding `#`. Backlog não interessa —
   o serviço é "live".
4. **Subscription única:** `domainEvents(correlationId, eventTypes, producers)`
   com filtro server-side. Sem filtros, o cliente recebe todo evento (modo
   monitor — útil para a página de monitoramento).
5. **Payload genérico:** o evento exposto carrega `payloadJson`/`metadataJson`
   como string. O cliente desserializa do jeito que precisar. Isso evita que
   o `realtime` precise conhecer o esquema de payload de cada serviço.
6. **`receivedAt`:** preenchido na chegada da mensagem ao consumer. Junto com
   `occurredAt` permite medir latência de fan-out (`receivedAt - occurredAt`).
7. **Sem dedupe:** o broker entrega at-least-once. Como este serviço só
   reflete o que vê e não tem efeito colateral persistente, dedupe é
   responsabilidade do cliente (filtra por `eventId` se quiser).
8. **Health: poll, não push.** Os serviços de domínio **não** publicam o
   próprio health no broker — o `realtime` faz HTTP poll do query
   `health` deles em intervalo `HEALTH_POLL_MS` (default 3s) com
   timeout `HEALTH_FETCH_TIMEOUT_MS` (default 1.5s). Cada serviço expõe
   o mesmo formato `Health { service, status, dependencies, ... }`.
9. **Auto-poll do realtime:** o próprio `realtime` aparece no array
   `servicesHealth` — sem HTTP, lê estado local diretamente
   (`RabbitmqService.isConnected`).

## Camadas

```
src/
├── @core/                   # bootstrap Nest
│   ├── app.module.ts
│   ├── main.ts
│   └── health.resolver.ts   # @Query health (formato canônico do monorepo)
├── application/
│   ├── @shared/
│   │   └── domain-event.envelope.ts   # cópia consumer-side do envelope canônico
│   ├── event-stream/
│   │   ├── event-stream.module.ts
│   │   ├── event-stream.service.ts    # PubSub wrapper (publish + asyncIterator)
│   │   ├── domain-event.consumer.ts   # binding "#" + parse + publish na stream
│   │   └── dto/
│   │       └── domain-event.model.ts  # @ObjectType DomainEvent
│   └── services-health/
│       ├── services-health.module.ts
│       ├── services-health.service.ts # state Map<service, ServiceHealth> + PubSub
│       ├── health-poller.service.ts   # setInterval por target + fetch /graphql
│       └── dto/
│           └── service-health.model.ts # @ObjectType ServiceHealth
└── infrastructure/
    ├── entrypoint/
    │   ├── entrypoint.module.ts
    │   ├── domain-event.resolver.ts       # @Subscription domainEvents
    │   └── services-health.resolver.ts    # @Query/@Subscription health-watcher
    ├── filters/
    │   └── all-exceptions.filter.ts
    └── rabbitmq/
        ├── rabbitmq.module.ts
        └── rabbitmq.service.ts
```

## Schema GraphQL (simplificado)

```graphql
type HealthDependency {
  name: String!         # 'rabbitmq' | 'postgres'
  status: String!       # 'up' | 'down'
  details: String
}

type Health {
  service: String!      # nome canônico
  status: String!       # 'ok' | 'degraded'
  dependencies: [HealthDependency!]!
  uptimeSeconds: Int!
  checkedAt: DateTime!
}

type ServiceHealth {
  service: String!
  url: String!
  reachable: Boolean!
  status: String!       # 'ok' | 'degraded' | 'unreachable'
  dependencies: [HealthDependency!]!
  uptimeSeconds: Int
  lastCheckedAt: DateTime!
  lastError: String
}

type DomainEvent {
  eventId: String!
  routingKey: String!
  eventType: String!
  eventVersion: Int!
  producer: String!
  correlationId: String!
  causationId: String
  occurredAt: DateTime!
  payloadJson: String!
  metadataJson: String
  receivedAt: DateTime!
}

type Query {
  health: Health!
  servicesHealth: [ServiceHealth!]!
}

type Subscription {
  domainEvents(
    correlationId: String
    eventTypes: [String!]
    producers: [String!]
  ): DomainEvent!
  serviceHealthChanged: ServiceHealth!
}
```

## Variáveis de ambiente

| Var | Default | Descrição |
|-----|---------|-----------|
| `PORT` | `4005` | Porta HTTP (a mesma porta serve WebSocket de subscription em `/graphql`) |
| `RABBITMQ_URL` | `amqp://guest:guest@localhost:5672` | URL do broker |
| `HEALTH_POLL_MS` | `3000` | Intervalo entre polls de health |
| `HEALTH_FETCH_TIMEOUT_MS` | `1500` | Timeout do fetch HTTP do health |
| `API_GATEWAY_GRAPHQL_URL` | `http://localhost:4001/graphql` | Alvo do poll do api-gateway |
| `ORDER_GRAPHQL_URL` | `http://localhost:4002/graphql` | Alvo do poll do order |
| `PAYMENT_GRAPHQL_URL` | `http://localhost:4003/graphql` | Alvo do poll do payment |
| `INVENTORY_GRAPHQL_URL` | `http://localhost:4004/graphql` | Alvo do poll do inventory |
| `REALTIME_GRAPHQL_URL` | `http://localhost:4005/graphql` | Só rotulagem; o poll do self é feito em memória |

## Como testar manualmente

1. Suba o broker e os serviços de domínio (`bun dev`).
2. Suba o realtime (`bun dev:realtime`).
3. Abra `http://localhost:4005/graphql` em um cliente que entenda WS
   (Apollo Sandbox, Altair, GraphiQL com link WS, etc.) e execute:
   ```graphql
   subscription {
     domainEvents {
       eventId routingKey producer correlationId occurredAt payloadJson
     }
   }
   ```
4. Em outra aba, dispare um `createOrder` no `api-gateway` (porta 4001).
   A subscription deve emitir `order.created`, depois `payment.approved` (ou
   `payment.failed`), depois `inventory.reserved` (ou `inventory.failed`).

## O que **não** colocar aqui

- ❌ Prisma, banco, ou qualquer estado durável.
- ❌ `@nestjs/cqrs` — não há comandos.
- ❌ Outbox — este serviço **só consome**.
- ❌ Mutations — leituras puras (Query) e Subscriptions apenas.
- ❌ Lógica de negócio (validação, regras, transformação além de
  serializar `payload` em JSON).
