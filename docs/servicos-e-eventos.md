# Serviços, eventos e sagas — tap-eda

> Documento de referência do estado **atual** do monorepo (jun/2026). Descreve
> como os serviços se relacionam, quais eventos trafegam no broker e como a
> saga de pedidos é orquestrada.

---

## 1. Visão geral

O **tap-eda** é um playground de arquitetura orientada a eventos (EDA) que
simula o processamento de pedidos de e-commerce. Vários serviços NestJS
independentes compartilham um exchange RabbitMQ (`tap-eda.events`) e expõem
seu comportamento em tempo real para um frontend React.

```mermaid
flowchart LR
  subgraph sync["Comunicação síncrona"]
    WC[webclient]
    AG[api-gateway :4001 GraphQL]
    ORgrpc[order gRPC :50052]
    ORhttp[order GraphQL :4002]
    RT[realtime :4005]
    WC --> AG
    AG -->|gRPC| ORgrpc
    AGpay[payment gRPC :50054]
    AGauth[auth gRPC :50053]
    AG -->|gRPC| AGpay
    AG -->|gRPC| AGauth
    ORgrpc -.->|mesmo processo| ORhttp
    RT -->|health poll GraphQL| ORhttp
    WC --> RT
  end

  subgraph async["Comunicação assíncrona (RabbitMQ)"]
  EX((tap-eda.events))
  ORhttp --> EX
  EX --> ORhttp
  EX --> PY[payment :4003]
  EX --> IV[inventory :4004]
  EX --> RT
  PY --> EX
  IV --> EX
  end
```

**Dois planos de comunicação:**

| Plano | Protocolo | Uso |
|-------|-----------|-----|
| **Commands / queries (BFF)** | GraphQL no api-gateway → gRPC no order (`:50052`), auth (`:50053`) e payment (`:50054`) | Pedidos; login; wallet/cartão |
| **Health / dev no order** | GraphQL HTTP `:4002` | Health poll do `realtime`; Playground local |
| **Eventos de domínio** | RabbitMQ topic exchange | Saga, integração entre bounded contexts, monitor em tempo real |

Contratos gRPC versionados em [`repos/contracts/proto/`](../repos/contracts/proto/).

O `api-gateway` e o `realtime` **não publicam** eventos de negócio. Apenas
`order`, `payment` e `inventory` escrevem no broker (via Transactional Outbox).

---

## 2. Mapa de serviços

| Serviço | Porta | Schema PG | Papel | Padrão arquitetural |
|---------|-------|-----------|-------|---------------------|
| **webclient** | 5173 (Vite) | — | UI React. Cadastro de pedidos + monitor de eventos em tempo real | SPA |
| **api-gateway** | 4001 | — | BFF GraphQL. Delega ao `order` (`:50052`), `auth` (`:50053`) e `payment` (`:50054`) via gRPC. Sem DB, sem broker | BFF |
| **order** | 4002 (+ gRPC 50052) | `orders` | **Orquestrador da saga.** Cria pedidos, emite comandos `order.*-requested` e reage a fatos dos participantes. Expõe gRPC para o BFF e GraphQL para health/dev | DDD + CQRS + Outbox |
| **payment** | 4003 (+ gRPC 50054) | `payment` | Saga: consome `order.payment-requested`, emite `payment.approved` / `payment.failed`. Wallet síncrono (cartão/preferência) via gRPC (ADR-008) | DDD + CQRS + Outbox + gRPC sync |
| **auth** | 4006 (+ gRPC 50053) | `auth` | Identity síncrono (OTP email + Google). Sem RabbitMQ/outbox (ADR-007) | CQRS + gRPC sync |
| **inventory** | 4004 | `inventory` | Consome `order.inventory-*-requested`, simula reserva/confirmação/liberação de estoque (~85% sucesso na reserva) | DDD + CQRS + Outbox |
| **realtime** | 4005 | — | Fan-out read-only. Consome **todos** os eventos (`#`) e expõe via GraphQL Subscription `domainEvents`. Também faz health poll dos demais serviços | PubSub + WS |

### Serviços planejados mas ainda não implementados

- **partner** — bounded context planejado para Partner, Operation, Bar e roster.
  Terá HTTP/GraphQL de health/dev em `:4007`, gRPC em `:50055`, schema
  PostgreSQL `partner` e saída de fatos selecionados via Transactional Outbox.
  Commands/queries serão síncronos e o serviço não participará da saga de
  Order. A execução está condicionada aos gates P-01 a P-05 do
  [ADR-009](./adr/ADR-009-partner-operation-bar.md); nenhum evento de `partner`
  integra ainda o catálogo implantado abaixo.
- **notification** — mencionado no README original; ainda não existe em `repos/`.

### Scripts de desenvolvimento (raiz)

```bash
bun dev:api         # api-gateway
bun dev:order       # order
bun dev:payment     # payment
bun dev:inventory   # inventory
bun dev:realtime    # realtime
bun dev:webclient   # frontend
```

---

## 3. Modelo de eventos

### Exchange e routing keys

- **Exchange:** `tap-eda.events` (topic, durable)
- **Routing key** = `eventType` do envelope (ex.: `order.created`, `payment.approved`)
- Declaradas em `src/domain/events/routing-keys.ts` de cada serviço de domínio

### Envelope canônico

Todo evento publicado segue o mesmo contrato (`domain-event.envelope.ts`):

```ts
type DomainEventEnvelope<T> = {
  eventId: string;           // UUID — chave de idempotência
  eventType: string;         // = routing key
  eventVersion: number;      // começa em 1
  occurredAt: string;        // ISO-8601
  producer: string;          // 'order-service' | 'payment-service' | 'inventory-service'
  correlationId: string;     // amarra todo o fluxo de um pedido
  causationId?: string;      // eventId que causou este evento
  payload: T;
  metadata?: Record<string, unknown>;
};
```

### Transactional Outbox

Nenhum handler publica direto no RabbitMQ. O fluxo de escrita é sempre:

```
Handler @Transactional
  → muta agregado
  → append no event store (OrderDomainEvent, etc.)
  → enqueue na MessageOutbox (status=PENDING)
  → commit da transação
OutboxWorker (assíncrono)
  → rabbitmq.publish(routingKey, envelope)
  → marca PUBLISHED
```

### Idempotência (at-least-once)

O broker entrega **pelo menos uma vez**. Consumidores dos serviços de domínio
deduplicam por `eventId` via tabela `ProcessedInboundEvent`, na mesma transação
do handler. O `realtime` **não** deduplica — é responsabilidade do cliente
filtrar por `eventId` se necessário.

---

## 4. Catálogo de eventos

### Eventos emitidos pelo `order`

| Routing key | Tipo | Quando |
|-------------|------|--------|
| `order.created` | Fato | Pedido criado (`CreateOrderHandler`) |
| `order.inventory-reservation-requested` | Comando de integração | Saga inicia reserva de estoque |
| `order.payment-requested` | Comando de integração | Estoque reservado → solicita pagamento |
| `order.inventory-confirmation-requested` | Comando de integração | Pagamento aprovado → confirma estoque |
| `order.inventory-release-requested` | Comando de compensação | Pagamento falhou → libera estoque |
| `order.completed` | Fato terminal | Saga concluída com sucesso |
| `order.failed` | Fato terminal | Saga falhou (inventory ou após compensação) |

### Eventos emitidos pelo `payment`

| Routing key | Tipo | Quando |
|-------------|------|--------|
| `payment.approved` | Fato | Pagamento simulado com sucesso (~80%) |
| `payment.failed` | Fato | Pagamento simulado recusado (~20%) |

### Eventos emitidos pelo `inventory`

| Routing key | Tipo | Quando |
|-------------|------|--------|
| `inventory.reserved` | Fato | Reserva bem-sucedida |
| `inventory.failed` | Fato | Reserva falhou (simulado ~15%) |
| `inventory.confirmed` | Fato | Estoque confirmado após pagamento |
| `inventory.released` | Fato | Estoque liberado (compensação) |

---

## 5. Saga orquestrada — Reserve → Pay → Confirm

A saga é **orquestrada pelo serviço `order`**. Os participantes (`payment`,
`inventory`) são reativos: consomem comandos e emitem fatos. O orquestrador
reage aos fatos e avança ou compensa.

### Estados internos do pedido

**`OrderStatus`** (visível no GraphQL):

| Valor | Significado |
|-------|-------------|
| `PROCESSING` | Saga em andamento |
| `COMPLETED` | Happy path concluído |
| `FAILED` | Falha terminal |

**`OrderSagaStep`** (interno, persistido mas não exposto no GraphQL):

| Passo | Significado |
|-------|-------------|
| `AWAITING_RESERVE` | Pedido criado; aguardando início da saga |
| `AWAITING_INVENTORY_RESULT` | Comando de reserva emitido; aguardando `inventory.reserved` ou `inventory.failed` |
| `AWAITING_PAYMENT` | Estoque reservado; aguardando `payment.approved` ou `payment.failed` |
| `AWAITING_CONFIRM` | Pagamento aprovado; aguardando `inventory.confirmed` |
| `AWAITING_RELEASE` | Pagamento falhou; aguardando `inventory.released` (compensação) |
| `DONE` | Saga encerrada (`COMPLETED` ou `FAILED`) |

**`OrderFailurePhase`** (metadado em falhas):

| Valor | Quando |
|-------|--------|
| `INVENTORY` | Falha na reserva de estoque |
| `PAYMENT` | Falha de pagamento (após compensação de estoque) |

### Diagrama — happy path

```
webclient
  → api-gateway.createOrder (GraphQL)
      → order.CreateOrderHandler
          [TX] Order(PROCESSING) + order.created → outbox
              → OutboxWorker → RabbitMQ

order.order-created-saga.consumer
  → StartOrderSagaHandler
      [TX] sagaStep=AWAITING_INVENTORY_RESULT
           + order.inventory-reservation-requested → outbox

inventory.order-inventory-reservation-requested.consumer
  → ReserveInventoryHandler
      [TX] InventoryReservation(RESERVED) + inventory.reserved → outbox

order.inventory-reserved-saga.consumer
  → AdvanceSagaOnInventoryReservedHandler
      [TX] sagaStep=AWAITING_PAYMENT
           + order.payment-requested → outbox

payment.order-payment-requested.consumer
  → ApprovePaymentHandler
      [TX] Payment(APPROVED) + payment.approved → outbox

order.payment-approved-saga.consumer
  → AdvanceSagaOnPaymentApprovedHandler
      [TX] sagaStep=AWAITING_CONFIRM
           + order.inventory-confirmation-requested → outbox

inventory.order-inventory-confirmation-requested.consumer
  → ConfirmInventoryHandler
      [TX] InventoryReservation(CONFIRMED) + inventory.confirmed → outbox

order.inventory-confirmed-saga.consumer
  → CompleteOrderHandler
      [TX] status=COMPLETED, sagaStep=DONE
           + order.completed → outbox
```

### Diagrama — falha na reserva de estoque

```
... (até order.inventory-reservation-requested)

inventory → inventory.failed

order.inventory-failed-saga.consumer
  → FailOrderOnInventoryFailedHandler
      [TX] status=FAILED, sagaStep=DONE, failurePhase=INVENTORY
           + order.failed → outbox
```

Sem compensação necessária — o estoque nunca foi reservado.

### Diagrama — compensação por falha de pagamento

```
... (até order.payment-requested)

payment → payment.failed

order.payment-failed-saga.consumer
  → CompensateOnPaymentFailedHandler
      [TX] sagaStep=AWAITING_RELEASE
           + order.inventory-release-requested → outbox

inventory.order-inventory-release-requested.consumer
  → ReleaseInventoryHandler
      [TX] InventoryReservation(RELEASED) + inventory.released → outbox

order.inventory-released-saga.consumer
  → MarkOrderFailedHandler
      [TX] status=FAILED, sagaStep=DONE, failurePhase=PAYMENT
           + order.failed → outbox
```

---

## 6. Matriz produtor → consumidor

| Evento | Produtor | Consumidores |
|--------|----------|--------------|
| `order.created` | order | order (saga: `StartOrderSaga`), realtime |
| `order.inventory-reservation-requested` | order | inventory, realtime |
| `inventory.reserved` | inventory | order (saga: `AdvanceOnInventoryReserved`), realtime |
| `inventory.failed` | inventory | order (saga: `FailOnInventoryFailed`), realtime |
| `order.payment-requested` | order | payment, realtime |
| `payment.approved` | payment | order (saga: `AdvanceOnPaymentApproved`), realtime |
| `payment.failed` | payment | order (saga: `CompensateOnPaymentFailed`), realtime |
| `order.inventory-confirmation-requested` | order | inventory, realtime |
| `inventory.confirmed` | inventory | order (saga: `CompleteOrder`), realtime |
| `order.inventory-release-requested` | order | inventory, realtime |
| `inventory.released` | inventory | order (saga: `MarkOrderFailed`), realtime |
| `order.completed` | order | realtime |
| `order.failed` | order | realtime |

Cada consumidor de domínio usa uma **fila durável** com binding na routing key
específica. O `realtime` usa fila **efêmera** (`autoDelete`, binding `#`) por
instância — não acumula backlog.

---

## 7. Onde vive cada peça no código

### Orquestrador (`order`)

```
repos/order/src/application/
  order/commands/create-order.handler.ts     ← entrada GraphQL
  saga/
    consumers/                               ← 8 consumers (fino: parse → commandBus)
    commands/                                ← 7 handlers de saga
    inbound-dedupe.ts                        ← dedupe por eventId
  @shared/domain-event.publisher.ts          ← outbox transacional

repos/order/src/domain/
  model/order.aggregate.ts                   ← transições de sagaStep + eventos
  events/routing-keys.ts                     ← todas as routing keys
```

### Participantes

| Serviço | Consumer | Handler |
|---------|----------|---------|
| payment | `order-payment-requested.consumer.ts` | `approve-payment.handler.ts` |
| inventory | `order-inventory-reservation-requested.consumer.ts` | `reserve-inventory.handler.ts` |
| inventory | `order-inventory-confirmation-requested.consumer.ts` | `confirm-inventory.handler.ts` |
| inventory | `order-inventory-release-requested.consumer.ts` | `release-inventory.handler.ts` |

### Fan-out (`realtime`)

```
repos/realtime/src/application/event-stream/
  domain-event.consumer.ts    ← binding "#" no exchange
  event-stream.service.ts     ← PubSub in-memory → Subscription GraphQL

repos/realtime/src/infrastructure/entrypoint/
  domain-event.resolver.ts    ← subscription domainEvents(correlationId?, eventTypes?, producers?)
```

### BFF (`api-gateway`)

```
repos/api-gateway/src/infrastructure/
  grpc/grpc-clients.module.ts  ← client gRPC (ORDER_GRPC_URL, :50052)
  clients/order.client.ts      ← delega createOrder, orderById, eventTimeline via gRPC
  entrypoint/order.resolver.ts ← delegação pura ao OrderClient
repos/contracts/proto/order/v1/order.proto  ← contrato tap.order.v1
```

### Frontend (`webclient`)

- **Cadastrar pedido:** mutation `createOrder` → api-gateway (4001)
- **Monitor:** subscription `domainEvents` → realtime (4005/ws)
- Labels dos eventos: `repos/webclient/src/features/monitor/lib/event-labels.ts`

---

## 8. Rastreabilidade

Todo fluxo de um pedido compartilha o mesmo **`correlationId`**:

1. Gerado no `CreateOrderHandler` pelo `DomainEventPublisher`
2. Retornado na resposta GraphQL de `createOrder`
3. Propagado em todos os envelopes subsequentes
4. Usado pelo webclient para filtrar a timeline no monitor

O **`causationId`** de cada evento aponta para o `eventId` do evento que o
causou, formando uma cadeia causal rastreável.

---

## 9. Regras de negócio simuladas

| Serviço | Regra | Probabilidade |
|---------|-------|---------------|
| payment | Aprovação do pagamento | ~80% `payment.approved`, ~20% `payment.failed` |
| inventory (reserva) | Sucesso na reserva | ~85% `inventory.reserved`, ~15% `inventory.failed` |
| inventory (confirmação/liberação) | Sempre determinístico após comando válido | 100% sucesso |

Parcelas do pedido: entre 1 e 3 (`Order.create` valida).

---

## 10. Garantias e limitações

| Aspecto | Comportamento |
|---------|---------------|
| Entrega de eventos | At-least-once (outbox + retry do worker) |
| Ordenação | Garantida por agregado dentro da transação; **não** garantida entre routing keys |
| Isolamento de dados | Cada serviço tem schema PG próprio (`?schema=orders`, `payment`, `inventory`) |
| Saga | Orquestração centralizada no `order`; compensação apenas para falha de pagamento |
| Realtime | Single-instance (PubSub em memória); multi-instância exigiria Redis/Kafka |

---

## 11. Documentação complementar

| Recurso | Conteúdo |
|---------|----------|
| [`AGENTS.md`](../AGENTS.md) | Orientações para agentes de IA |
| [`.cursor/rules/events-overview.mdc`](../.cursor/rules/events-overview.mdc) | Regra Cursor com overview de eventos |
| [`repos/order/docs/`](../repos/order/docs/README.md) | Docset canônico de padrões (DDD, CQRS, outbox) |
| [`repos/realtime/docs/`](../repos/realtime/docs/README.md) | Detalhes do fan-out e health watcher |

---

## 12. Resumo visual da saga

```
                    ┌─────────────────────────────────────────────────────────┐
                    │                     ORDER (orquestrador)               │
                    │  PROCESSING ──────────────────────────────► COMPLETED   │
                    │       │                                        ▲         │
                    │       │ inventory.failed                         │         │
                    │       ├──────────────────────────────────► FAILED (INV)   │
                    │       │                                                  │
                    │       │ payment.failed → release → inventory.released     │
                    │       └──────────────────────────────────► FAILED (PAY)   │
                    └─────────────────────────────────────────────────────────┘
                                          │
          ┌───────────────────────────────┼───────────────────────────────┐
          ▼                               ▼                               ▼
    INVENTORY                         PAYMENT                        REALTIME
  reserve / confirm / release        approve / fail                  fan-out → UI
```

**Sequência feliz:** Reserve → Pay → Confirm → `order.completed`

**Falha inventory:** `inventory.failed` → `order.failed` (sem compensação)

**Falha payment:** `payment.failed` → release → `inventory.released` → `order.failed`
