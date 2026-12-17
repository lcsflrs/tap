# 05 — Infraestrutura do `inventory`: o que diverge do canônico

O padrão completo está em [`repos/order/docs/05-infrastructure-layer.md`](../../order/docs/05-infrastructure-layer.md). Este arquivo lista **só** as diferenças do `inventory`. Se algo não está aqui, é idêntico ao canônico.

## Wiring

- Módulo Prisma do serviço: `InventoryPrismaModule`, em `src/infrastructure/prisma/prisma-kernel.module.ts`.
- Delegate do event store: `{ provide: DOMAIN_EVENT_DELEGATE, useValue: 'inventoryDomainEvent' }` (o `order` usa `'orderDomainEvent'`).
- Porta de repositório: `InventoryReservationRepository` → `InventoryReservationPrismaRepository`.

Os adapters `PrismaDomainEventStore`, `PrismaOutbox`, `PrismaProcessedInboundEventRepository`, o `OutboxModule` e o `RabbitmqModule` vêm de `@tap/kernel/infrastructure` — mesma ligação `useExisting` do `order`.

## Entrypoints

- **Sem gRPC.** O `inventory` não é chamado sincronamente por ninguém: sua única interface externa é a fila. O GraphQL em `:4004` existe para a query `health` (que o `realtime` faz poll) e para `eventTimeline`, usada em debug.
- `eventTimeline` vem do kernel: o `EntrypointModule` registra `OutboxEventTimelineResolver` e `OutboxEventTimeline`, que lê `messageOutbox` por `correlationId` pelo `KERNEL_PRISMA_CLIENT`. É read-path puro, fora de transação — permitido pela regra de camada.

## Consumers

Não existe pasta `saga/`: a orquestração vive no `order`. Os três consumers do `inventory` ficam em `src/application/order/`, nomeados pelo evento consumido:

| Consumer | Fila | Command |
|---|---|---|
| `order-inventory-reservation-requested.consumer.ts` | `inventory.order.inventory-reservation-requested` | `ReserveInventoryCommand` |
| `order-inventory-confirmation-requested.consumer.ts` | `inventory.order.inventory-confirmation-requested` | `ConfirmInventoryCommand` |
| `order-inventory-release-requested.consumer.ts` | `inventory.order.inventory-release-requested` | `ReleaseInventoryCommand` |

O dedupe por `inboundEventId` é feito inline em cada handler (o `order` extrai o mesmo bloco para o helper `saga/inbound-dedupe.ts`).

## Simulação de falha

`ReserveInventoryHandler` decide reserva/falha por sorteio (`Math.random() >= 0.15`), para exercitar o caminho de compensação da saga sem um catálogo de estoque real. É a única regra "de negócio" não determinística do monorepo e deve sair quando houver estoque de verdade.
