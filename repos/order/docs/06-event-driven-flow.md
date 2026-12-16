# 06 — Fluxo Event-Driven Ponta a Ponta

> Este documento rastreia, linha por linha, o ciclo de vida de um evento de domínio usando `order.created` como referência canônica. Reproduza o mesmo padrão para qualquer novo evento.

## Passo 0 — Request chega no resolver

Cliente envia mutation GraphQL:

```graphql
mutation {
  createOrder(input: { ... }) {
    id
    status
    totalInCents
    correlationId
  }
}
```

`OrderResolver.createOrder` cria `new CreateOrderCommand(input)` e chama `commandBus.execute(...)`. Nenhuma lógica aqui — só ponte.

## Passo 1 — Handler abre transação

`CreateOrderHandler.execute` é anotado `@Transactional()`. O `ClsPluginTransactional` + `TransactionalAdapterPrisma` registram uma tx Prisma no CLS (scope da requisição). Todo `TransactionHost.tx` dentro deste escopo compartilha a mesma conexão e transação.

## Passo 2 — Factory monta o agregado

`buildOrderFromCreateInput(input)`:

1. Valida o input (lança `BadRequestException`).
2. Converte primitivos em VOs (`Id`, `Cents`).
3. Chama `Order.create(...)`.

## Passo 3 — Agregado valida invariantes e emite evento

`Order.create` valida (`items.length`, `installments`) e chama `this.apply(new OrderCreatedEvent(...))`. O evento entra na fila interna do `AggregateRoot` (`getUncommittedEvents`).

**Importante:** o `eventId` é gerado **agora**, no construtor de `DomainEvent`. Este id é o que vai amarrar stream + outbox + envelope + consumidor.

## Passo 4 — Repositório persiste o state

`orderRepository.save(order)` usa `OrderMapper.toPersistence(order)` para converter para `Prisma.OrderCreateInput` e faz `txHost.tx.order.create({ data: ... })`. Isso insere `Order` + `OrderItem`s (via nested create) na tx atual.

## Passo 5 — Publisher drena eventos e os processa um a um

`domainEventPublisher.publishFrom(order, { producer: 'order-service' })`:

1. `order.pullDomainEvents()` copia e esvazia (`commit()`) a fila interna.
2. Gera `correlationId` novo (já que `context.correlationId` foi omitido).
3. Para cada evento, chama `persistAndEnqueue`:
   - `aggregateVersion = eventStore.nextVersion(aggregateType, aggregateId)` → `SELECT ... WHERE aggregateType = ... AND aggregateId = ... ORDER BY aggregateVersion DESC LIMIT 1` e `+1`.
   - `eventStore.append(...)` → `INSERT INTO OrderDomainEvent`.
   - `envelope = buildDomainEventEnvelope(...)` com `eventId`, `eventType`, `producer`, `correlationId`, `payload`, etc.
   - `outbox.enqueue(...)` → `INSERT INTO MessageOutbox (status=PENDING)`.

**Tudo na mesma transação.** Ou tudo commita, ou nada — mesmo em falha de banco, o broker nunca vê um evento sem persistência correspondente.

## Passo 6 — Transação commita

Controle volta ao handler. Retorna `{ id, status, totalInCents, correlationId }`. O cliente já sabe o `correlationId` antes do evento ter saído do broker.

## Passo 7 — Worker assíncrono despacha a outbox

`OutboxWorkerService` roda a cada `OUTBOX_POLL_MS` ms. Em cada ciclo:

1. `findMany({ where: { status: PENDING }, orderBy: { createdAt: 'asc' }, take: batchSize })`.
2. Para cada linha:
   - `rabbitmq.publish(row.routingKey, envelope)` → envia ao exchange `tap-eda.events`.
   - Se falhar: incrementa `attempts`, seta `lastError`, marca `FAILED` se excedeu `maxAttempts`. **Mantém** `PENDING` caso contrário.
   - Se sucesso: marca `status = PUBLISHED`, `publishedAt = now()`. Se **este** update falhar (flake de DB após envio OK), tenta retry inline com `postPublishBackoff` (`100ms, 500ms, 2000ms` por padrão). Persistindo a falha, aceita re-publicação no próximo ciclo — consumidor precisa deduplicar por `eventId`.

## Passo 8 — RabbitMQ entrega

Exchange `topic` encaminha para filas ligadas a routing keys matchables (`order.created`, `order.*`, `#`, etc.). Cada serviço consumidor (payment, inventory, realtime) declara sua própria fila e a binda. Filas de trabalho de domínio levam `x-dead-letter-exchange: tap-eda.dlx`.

## Passo 9 — Consumidor processa

Consumer fino valida o envelope (`parseDomainEventEnvelope`). Envelope inválido → `PoisonMessageError` → DLQ sem retry. Envelope válido → `commandBus.execute(...)`. O handler deduplica por `eventId` (`ProcessedInboundEvent`) na mesma `@Transactional()`, processa e emite novos eventos (com `causationId` = `eventId` inbound).

## Passo 9b — Falha no consumo

| Falha | Destino |
|---|---|
| JSON inválido / `PoisonMessageError` | DLQ (`tap-eda.dlq`) imediata via DLX da fila |
| Exceção transitória no handler | Fila de retry do nível (`tap-eda.retry.<D>ms`); após TTL volta à fila de origem |
| Tentativas esgotadas | Publicação explícita na DLX com headers `x-tap-*` |
| `retryPolicy: false` (realtime) | `ack` + log — fan-out ao vivo não re-tenta |

A re-entrega após retry **não** passa pelo exchange principal (evita re-exibir no `realtime`). Idempotência continua garantida pelo dedupe por `eventId`. Procedimento de replay: [`docs/recipes/replay-da-dlq.md`](../../../docs/recipes/replay-da-dlq.md).

## Invariantes ponta a ponta

| # | Invariante | Onde é garantido |
|---|---|---|
| I1 | Um evento **nunca** é publicado sem ter sido persistido no event store. | Mesma transação: append + enqueue + save. |
| I2 | Uma linha `MessageOutbox` **nunca** fica órfã de evento. | `domainEventId` conecta; FK `SetNull` preserva outbox se stream for removido. |
| I3 | `eventId` é estável em toda a cadeia (stream → outbox → broker → consumer). | Reuso do `randomUUID` gerado no `DomainEvent`. |
| I4 | `aggregateVersion` é monotônico e único por `(aggregateType, aggregateId)`. | Constraint canônica `@@unique([aggregateType, aggregateId, aggregateVersion])` em Prisma; em streams de tipo único, `(aggregateId, aggregateVersion)` é equivalente. |
| I5 | Ordem de publicação por fluxo é `createdAt` da outbox. | `orderBy: { createdAt: 'asc' }` no worker. **Não é** ordem global estrita — diferentes aggregateIds competem; use `correlationId` para narrar um fluxo. |
| I6 | `correlationId` rastreia um fluxo de ponta a ponta. | Gerado no publisher, gravado em todos os envelopes subsequentes e na outbox. Query `eventTimeline(correlationId)` lê a outbox. |

## Como debugar um fluxo

1. Faça a mutation, anote o `correlationId` retornado.
2. `query { eventTimeline(correlationId: "...") { eventType producer occurredAt payloadJson } }` — lista tudo que o `order` enfileirou para aquele fluxo, em ordem cronológica.
3. Para ver também o stream append-only (auditoria mais fiel, inclusive eventos que não saíram da outbox):
   - `SELECT * FROM "OrderDomainEvent" WHERE "aggregateId" = '<orderId>' ORDER BY "aggregateVersion"`.
4. Para ver o estado da outbox:
   - `SELECT id, status, attempts, lastError, publishedAt FROM "MessageOutbox" WHERE "correlationId" = '...'`.

## Retries e idempotência — contrato público

- **Publisher e consumer garantem "at-least-once".** O consumidor **deve** deduplicar pelo `eventId` — retries do kernel reentregam a mesma mensagem.
- **Poison não é re-tentado.** Envelope fora do contrato vai direto para a DLQ.
- **Reentrância no handler de escrita síncrona (GraphQL/gRPC) é proibida** sem chave de idempotência explícita. Se uma tx falha no lado do cliente, a retentativa gera novo `correlationId` (novo fluxo). No caminho de eventos, a chave é o `eventId` inbound.
