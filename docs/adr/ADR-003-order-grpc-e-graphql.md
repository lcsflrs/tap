# ADR-003 — `order` mantém GraphQL em `:4002` além do gRPC em `:50052`

**Status:** Aceito

## Contexto

O `api-gateway` delega writes e reads transacionais ao `order` via gRPC (`ORDER_GRPC_URL`, porta padrão `50052`). O `order` também expõe GraphQL HTTP na porta `4002`. Sem documentação explícita, isso parece duplicação a ser removida.

## Decisão

O `order` mantém **duas superfícies de rede** no mesmo processo:

| Superfície | Porta | Uso |
|------------|-------|-----|
| gRPC | `50052` | Superfície de escrita/leitura para o BFF (`createOrder`, `orderById`, `eventTimeline`) |
| GraphQL HTTP | `4002` | Health poll do `realtime`; Playground local para debug |

O GraphQL **não** é a superfície de escrita para o cliente web — o webclient usa o `api-gateway` (`:4001`).

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|-------------|------------------------|
| Remover GraphQL do `order` | `realtime` faz health poll via HTTP GraphQL; remover exigiria novo endpoint de health ou mudar o poller |
| Expor gRPC no `realtime` para health | `realtime` não deve depender de gRPC; health poll é HTTP simples |
| BFF também via GraphQL ao `order` | Já resolvido: BFF usa gRPC com contratos em `@tap/contracts` |

## Consequências

- **Positivas:** debug local com Playground; health poll uniforme (todos os serviços expõem `query { health }`); gRPC para contrato tipado no BFF.
- **Negativas:** duas superfícies a manter no `order`; agente pode adicionar mutations GraphQL no `order` por engano.
- **Gatilho de revisão:** se o `realtime` passar a usar health check não-GraphQL (ex.: gRPC health ou `/health` REST), reavaliar necessidade do GraphQL no `order`.
