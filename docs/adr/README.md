# ADRs — Architecture Decision Records

Registro das decisões arquiteturais aceitas no **tap-eda**. Cada ADR documenta o *porquê* de escolhas que podem parecer inconsistências para quem lê o código sem contexto.

Para padrões de implementação (handlers, outbox, camadas), use o docset canônico em [`repos/order/docs/`](../repos/order/docs/README.md).

| ADR | Decisão | Status |
|-----|---------|--------|
| [ADR-001](./ADR-001-schema-por-servico-em-dev.md) | Um Postgres com schema por serviço em desenvolvimento | Aceito — revisar no lançamento |
| [ADR-002](./ADR-002-saga-orquestrada.md) | Saga orquestrada pelo `order`, não coreografada | Aceito |
| [ADR-003](./ADR-003-order-grpc-e-graphql.md) | `order` mantém GraphQL (`:4002`) além do gRPC (`:50052`) | Aceito |
| [ADR-004](./ADR-004-kernel-compartilhado.md) | Kernel compartilhado (`@tap/kernel`) entre write-models | Aceito |
| [ADR-005](./ADR-005-at-least-once-dedupe-eventid.md) | Entrega at-least-once com dedupe por `eventId` | Aceito |
| [ADR-006](./ADR-006-api-gateway-bff-puro.md) | `api-gateway` é BFF puro (sem domínio, sem broker) | Aceito |

## Como registrar uma nova decisão

1. Criar `ADR-NNN-<titulo-curto>.md` neste diretório.
2. Incluir: contexto, decisão, alternativas consideradas, consequências, status.
3. Adicionar entrada na tabela acima.
4. Manter cada ADR em ~1 página — detalhe técnico fica no docset de código.
