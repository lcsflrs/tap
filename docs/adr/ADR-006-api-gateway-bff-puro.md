# ADR-006 — `api-gateway` é BFF puro

**Status:** Aceito

## Contexto

O monorepo tem um serviço `api-gateway` na porta `4001` que expõe GraphQL ao webclient. Poderia evoluir para um "backend completo" com domínio, persistência e publicação de eventos — padrão comum em projetos menores.

## Decisão

O `api-gateway` é **Backend-for-Frontend puro**:

- Expõe GraphQL ao webclient.
- Delega `createOrder`, `orderById` e `eventTimeline` ao `order` via gRPC (`ORDER_GRPC_URL`, `:50052`).
- Contratos em `@tap/contracts` (protobuf).

**Não** contém:

- Domínio, agregados ou regras de negócio
- Prisma, banco de dados ou migrations
- RabbitMQ ou publicação de eventos
- CQRS (`CommandBus`/`QueryBus` de domínio)
- Transactional Outbox

Toda regra de negócio, persistência e publicação de eventos vive no `order` (e análogos em `payment`/`inventory`).

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|-------------|------------------------|
| Gateway publica `order.created` | Duplica responsabilidade; quebra atomicidade outbox; dois pontos de escrita |
| Gateway com DB read model | Viola separação BFF; read models pertencem ao serviço de domínio ou fan-out (`realtime`) |
| Sem gateway (webclient direto no `order`) | Expõe superfície interna; mistura contrato de domínio com contrato de UI |

## Consequências

- **Positivas:** fronteira clara; agente não adiciona Prisma/RabbitMQ no gateway por engano; BFF pode evoluir contrato GraphQL sem tocar write-model.
- **Negativas:** latência extra (GraphQL → gRPC → handler); gateway não pode fazer agregação cross-service sem novos endpoints gRPC no `order`.
- **Gatilho de revisão:** se o BFF precisar agregar dados de múltiplos serviços de domínio, avaliar GraphQL federation ou novos contratos gRPC — **sem** mover domínio ao gateway.
