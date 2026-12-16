# Documentação Tap — Rewrite Frontend

Especificação completa do tap-web para recriar o frontend em um novo repositório, consumindo a **API Tap existente**.

> **Prioridade de implementação:** P0 (login + fichas) deve ser implementado primeiro. Os demais módulos estão documentados para paridade futura — ver [prioridades.md](./prioridades.md).

## Índice geral

### Prioridade e roadmap

| Documento | Conteúdo |
|-----------|----------|
| [prioridades.md](./prioridades.md) | P0 → P3: o que implementar primeiro no novo repo |
| [fora-de-escopo.md](./fora-de-escopo.md) | Índice rápido do que não é P0 (com links para docs completas) |

### P0 — Implementar primeiro

| Documento | Conteúdo |
|-----------|----------|
| [p0-autenticacao.md](./p0-autenticacao.md) | Login Google + cadastro pendente |
| [p0-fichas.md](./p0-fichas.md) | Catálogo → carrinho → payment token → checkout |
| [api-consumida-p0.md](./api-consumida-p0.md) | Endpoints usados exclusivamente no P0 |
| [frontend-p0.md](./frontend-p0.md) | Rotas, estado e componentes do P0 |

### Módulos funcionais (documentação completa)

| Documento | Prioridade | Conteúdo |
|-----------|------------|----------|
| [modulos/autenticacao.md](./modulos/autenticacao.md) | P0 | Auth de clientes (expansão do P0) |
| [modulos/fichas.md](./modulos/fichas.md) | P0 | Compra de fichas (expansão do P0) |
| [modulos/convites-ingressos.md](./modulos/convites-ingressos.md) | P1 | Convites, ingressos, promotor |
| [modulos/loja-wallet.md](./modulos/loja-wallet.md) | P1–P2 | Store, checkout, carteira digital |
| [modulos/gestao-operacional.md](./modulos/gestao-operacional.md) | P3 | Workers: caixa, montador, atendente, gerente, porteiro |
| [modulos/landing-policies.md](./modulos/landing-policies.md) | P3 | Landing page e política de privacidade |

### API (referência completa)

| Documento | Conteúdo |
|-----------|----------|
| [api/README.md](./api/README.md) | Convenções, auth, env vars, clientes HTTP |
| [api/auth.md](./api/auth.md) | Sign-in Google, pendent-data |
| [api/party.md](./api/party.md) | Catálogo e management de festas |
| [api/store.md](./api/store.md) | Catálogo de loja |
| [api/customer.md](./api/customer.md) | Pedidos, cartões, histórico |
| [api/payment.md](./api/payment.md) | Pagamentos, PIX, wallet, ingressos |
| [api/payment-token.md](./api/payment-token.md) | Tokens/QR de fichas |
| [api/worker.md](./api/worker.md) | Login e gestão de workers |
| [api/promoter.md](./api/promoter.md) | Convites de promotor |
| [api/websocket.md](./api/websocket.md) | Eventos Socket.IO |

### Frontend (referência completa)

| Documento | Conteúdo |
|-----------|----------|
| [frontend/rotas.md](./frontend/rotas.md) | Mapa de todas as 22 rotas |
| [frontend/estado.md](./frontend/estado.md) | Redux (2 stores) + 7 contexts |
| [frontend/componentes.md](./frontend/componentes.md) | Componentes por domínio |
| [frontend/comportamento-modais.md](./frontend/comportamento-modais.md) | **Quando cada modal abre, transições e triggers** |
| [frontend/ui-estilos.md](./frontend/ui-estilos.md) | **Cores, layout e estilo visual por tela** |
| [frontend/aprendizados-catalogo.md](./frontend/aprendizados-catalogo.md) | **Gotchas do catálogo/carrinho Vite + o que implementar a seguir** |
| [frontend/integracoes.md](./frontend/integracoes.md) | Google, IOPay, Socket.IO, analytics |

### Modelos de dados

| Documento | Conteúdo |
|-----------|----------|
| [modelos/entidades.md](./modelos/entidades.md) | Tipos, enums e DTOs |

### Templates

| Documento | Conteúdo |
|-----------|----------|
| [templates/tela.template.md](./templates/tela.template.md) | Template para documentar telas |

## Legenda

| Tag | Significado |
|-----|-------------|
| **P0** | Implementar no novo repo primeiro |
| **P1** | Segunda fase |
| **P2** | Terceira fase |
| **P3** | Quarta fase |
| `ativo` | Em uso no tap-web atual |
| `legado` | Em `(old)/` — referência, reimplementar |
| `teste` | Em `(test)/` — experimental |
| `comentado` | Código desativado |

## Glossário

| Termo | Definição |
|-------|-----------|
| **Ficha** | QR code digital para retirar bebidas no bar |
| **Payment token** | Entidade backend de uma ficha em aberto |
| **Party** | Festa/evento (`partyId`) |
| **Shop** | Loja vinculada (`shopId`) — fluxo store separado |
| **Worker** | Funcionário do bar (caixa, montador, atendente, gerente) |
| **Ingresso** | Ticket de entrada na festa (fluxo invite) |
| **Promotor** | Usuário que envia convites e acompanha conversões |

## Stack atual

Next.js 13 (App Router), React 18, Redux Toolkit, NextAuth v4, Axios, Socket.IO, Tailwind/shadcn, IOPay, Framer Motion.

## Ordem de leitura

**Para começar o rewrite (P0):**
1. [prioridades.md](./prioridades.md)
2. [p0-autenticacao.md](./p0-autenticacao.md) → [p0-fichas.md](./p0-fichas.md)
3. [api-consumida-p0.md](./api-consumida-p0.md) → [frontend-p0.md](./frontend-p0.md)

**Para visão completa do sistema:**
1. [frontend/rotas.md](./frontend/rotas.md)
2. Módulos em [modulos/](./modulos/)
3. [api/README.md](./api/README.md) + domínios em [api/](./api/)
