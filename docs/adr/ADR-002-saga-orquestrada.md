# ADR-002 — Saga orquestrada, não coreografada

**Status:** Aceito

## Contexto

O fluxo de pedido (Reserve → Pay → Confirm, com compensação em falha de pagamento) é uma saga distribuída. Existem dois padrões principais:

- **Coreografia:** cada participante reage a eventos e emite o próximo sem coordenador central.
- **Orquestração:** um coordenador central emite comandos e reage a fatos dos participantes.

O README original descrevia coreografia (`payment` consumindo `order.created`, `inventory` consumindo `payment.approved`). O código implementa orquestração.

## Decisão

A máquina de estados da saga vive no agregado `Order`, com guardas por `sagaStep` (`AWAITING_RESERVE` → `AWAITING_INVENTORY_RESULT` → `AWAITING_PAYMENT` → `AWAITING_CONFIRM` → `DONE`).

- O `order` emite **comandos de integração** (`order.inventory-*-requested`, `order.payment-requested`).
- `payment` e `inventory` são **reativos**: consomem comandos e emitem fatos (`payment.approved`, `inventory.reserved`, etc.).
- O `order` reage aos fatos via consumers de saga e avança ou compensa.

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|-------------|------------------------|
| Coreografia pura | Fluxo implícito espalhado entre serviços; difícil visualizar estado global; compensação ambígua |
| Orquestrador externo (Camunda, Temporal) | Complexidade operacional desproporcional para um playground |
| Choreografia com `order.created` como trigger universal | Participantes precisariam conhecer a ordem da saga; `order` perderia visibilidade do estado |

## Consequências

- **Positivas:** estado da saga visível em um lugar (`Order.sagaStep`); compensação explícita; timeline rastreável por `correlationId`.
- **Negativas:** `order` conhece o vocabulário dos participantes (15 routing keys no `order` vs. 3 no `payment`); `order` é ponto de evolução central da saga.
- **Gatilho de revisão:** se a saga ganhar muitos participantes ou regras de branching complexas, reavaliar orquestrador externo.
