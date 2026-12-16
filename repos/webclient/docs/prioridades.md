# Prioridades de Implementação

Este documento define a ordem sugerida para recriar o frontend. **Toda a funcionalidade está documentada** — a prioridade indica apenas a sequência de implementação no novo repositório.

> **Vite (em andamento):** catálogo + carrinho já existem em `#/catalog/:id`. Aprendizados e **próximos passos ordenados** → [frontend/aprendizados-catalogo.md](./frontend/aprendizados-catalogo.md).

## P0 — Fundação (implementar primeiro)

| Feature | Doc | Rotas |
|---------|-----|-------|
| Login Google OAuth | [p0-autenticacao.md](./p0-autenticacao.md) | Modais globais |
| Cadastro pendente (CPF/telefone) | [p0-autenticacao.md](./p0-autenticacao.md) | Modais globais |
| Catálogo da festa | [p0-fichas.md](./p0-fichas.md) | `/shopping/[partyId]` |
| Carrinho de fichas | [p0-fichas.md](./p0-fichas.md) | `/shopping/[partyId]`, `/cart` |
| Adicionar/autenticar cartão | [p0-fichas.md](./p0-fichas.md) | Modais de pagamento |
| Gerar payment token + QR | [p0-fichas.md](./p0-fichas.md) | `/checkout` |
| Status de pagamento (WebSocket) | [api/websocket.md](./api/websocket.md) | `/checkout` |

**Critério de conclusão P0:** usuário loga, compra ficha e vê confirmação de pagamento.

## P1 — Convites, ingressos e carteira

| Feature | Doc | Rotas |
|---------|-----|-------|
| Página de convite | [modulos/convites-ingressos.md](./modulos/convites-ingressos.md) | `/invite/[partyId]` |
| Compra de ingresso (cartão/PIX) | [modulos/convites-ingressos.md](./modulos/convites-ingressos.md) | Modais |
| Enviar convite | [modulos/convites-ingressos.md](./modulos/convites-ingressos.md) | `InviteModal` |
| Dashboard promotor | [modulos/convites-ingressos.md](./modulos/convites-ingressos.md) | `/invite/[partyId]/management` |
| Carteira digital | [modulos/loja-wallet.md](./modulos/loja-wallet.md) | `/store/wallet` |
| Adicionar saldo via PIX | [modulos/loja-wallet.md](./modulos/loja-wallet.md) | Modais de balance |

## P2 — Loja (store)

| Feature | Doc | Rotas |
|---------|-----|-------|
| Catálogo por shopId | [modulos/loja-wallet.md](./modulos/loja-wallet.md) | `/store/products/[shopId]` |
| Checkout store (cartão/saldo) | [modulos/loja-wallet.md](./modulos/loja-wallet.md) | `/store/checkout` |
| Pagamento com saldo | [modulos/loja-wallet.md](./modulos/loja-wallet.md) | Modais |
| Histórico de compras | [modulos/loja-wallet.md](./modulos/loja-wallet.md) | `/store/wallet` |

## P3 — Gestão operacional e marketing

| Feature | Doc | Rotas |
|---------|-----|-------|
| Login worker | [modulos/gestao-operacional.md](./modulos/gestao-operacional.md) | `/admin` |
| Caixa (venda de fichas) | [modulos/gestao-operacional.md](./modulos/gestao-operacional.md) | `/admin/worker/cashier` |
| Montador (fila real-time) | [modulos/gestao-operacional.md](./modulos/gestao-operacional.md) | `/admin/worker/mounter` |
| Atendente (processar token) | [modulos/gestao-operacional.md](./modulos/gestao-operacional.md) | `/admin/worker/processing/[token]` |
| Gerente (métricas, lotes, workers) | [modulos/gestao-operacional.md](./modulos/gestao-operacional.md) | `/admin/worker/manager/*` |
| Porteiro (CPF na entrada) | [modulos/gestao-operacional.md](./modulos/gestao-operacional.md) | `/admin/worker/doorman` |
| Landing page | [modulos/landing-policies.md](./modulos/landing-policies.md) | `/` |
| Política de privacidade | [modulos/landing-policies.md](./modulos/landing-policies.md) | `/policy` |

## Diagrama de fases

```mermaid
flowchart LR
    P0[P0 Auth + Fichas]
    P1[P1 Convites + Wallet]
    P2[P2 Store]
    P3[P3 Management + Landing]

    P0 --> P1
    P1 --> P2
    P2 --> P3
```

## Dependências entre fases

| Fase | Depende de |
|------|------------|
| P0 | — |
| P1 | P0 (auth, cartões, pagamento) |
| P2 | P0 + P1 (wallet opcional para saldo) |
| P3 | P0 (payment tokens, party catalog) |

## O que não replicar do legado

Documentado em cada módulo, mas em resumo:

- Dois clientes HTTP (`api` + `apiGateway`) → unificar
- URLs Socket.IO hardcoded → usar env
- `partyId` hardcoded (`1`, `3`) em management → parametrizar
- Rotas `(test)/` e `(old)/` → reimplementar com estrutura limpa
- `dangerouslySetInnerHTML` para QR → usar lib de QR
