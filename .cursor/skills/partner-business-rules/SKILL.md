---
name: partner-business-rules
description: Inventaria regras de negócio da Tap antiga e grava o catálogo do futuro serviço partner (Partner, Operation, Ticketing, Bar). Use when investigating legacy tap-api/tap-web/tap-store/tap-sales, validating what belongs in partner, or before creating repos/partner.
---

# Partner — catálogo de regras (fase de investigação)

Esta skill é a **fase 1**. Não implementa `repos/partner`, proto, Prisma nem ADR.

Entregar regras **com evidência** do legado, classificadas no vocabulário alvo, e **esperar o humano marcar** fica / não fica / depois / dúvida. Só então o catálogo vira briefing de implementação.

Leia [reference.md](reference.md) antes de investigar (vocabulário, caminhos, decisões já tomadas, formato R-XXX).

## Gate

Arquivo canônico: [`docs/partner/catalogo-regras.md`](../../../docs/partner/catalogo-regras.md)

| `Status` no topo do catálogo | O que fazer |
|---|---|
| `rascunho` ou `aguardando validação` | Investigar / atualizar o catálogo. **Não** criar o serviço. |
| `validado` | Outro agente pode implementar. Esta skill não é o fluxo de código. |
| ausente / sem status | Tratar como `rascunho`. |

Se o usuário pedir para criar `repos/partner` e o status não for `validado`: recuse, aponte o catálogo, continue a investigação ou a validação.

## Fluxo

1. Ler `reference.md` + o catálogo atual (se já houver regras).
2. Investigar o legado listado em `reference.md` — código primeiro, `repos/webclient/docs/` só como índice.
3. Escrever/atualizar `docs/partner/catalogo-regras.md` no formato R-XXX.
4. Status → `aguardando validação`. Entregar no chat o índice + tabela + 5–15 perguntas fechadas.
5. Na mensagem seguinte do humano: só aplicar as marcações no catálogo. Quando ele confirmar o conjunto, Status → `validado`.

Não invente regra. Ambíguo → evidência + pergunta. Não reabra decisões da seção "Já decidido" em `reference.md`.
