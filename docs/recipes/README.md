# Receitas de nível de monorepo

Procedimentos que atravessam mais de um repositório ou criam membros novos do workspace.

| Receita | Quando usar |
|---|---|
| [Adicionar um novo serviço participante](./novo-servico-participante.md) | Criar um write-model novo que participa da saga, no molde de `payment` e `inventory` |
| [Replay manual a partir da DLQ](./replay-da-dlq.md) | Inspecionar e reprocessar mensagens em `tap-eda.dlq` após corrigir a causa |

Para mudanças **dentro** de um serviço que já existe — novo evento, novo command, novo agregado, nova query — as receitas estão no docset canônico: [`repos/order/docs/08-recipes.md`](../../repos/order/docs/08-recipes.md).

Decisões arquiteturais aceitas ficam em [`docs/adr/`](../adr/README.md).
