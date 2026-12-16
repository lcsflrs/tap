# API — Convenções e Configuração

Referência de como o tap-web consome a API Tap. **Não é spec de backend** — documenta o comportamento observado no frontend.

## Clientes HTTP

| Cliente | Arquivo | Base URL |
|---------|---------|----------|
| `api` | `src/utils/api/api.ts` | Hardcoded por `NEXT_PUBLIC_ENVIRONMENT` |
| `apiGateway` | `src/app/api/gateway/api.gateway.ts` | `NEXT_PUBLIC_MAIN_API_URL` |

### URLs por ambiente (`api`)

| `NEXT_PUBLIC_ENVIRONMENT` | URL |
|---------------------------|-----|
| `prod` | `https://api.tapapp.com.br` |
| `hml` | `https://hml.api.tapapp.com.br` |
| default (dev) | `http://localhost:5000` |

## Autenticação

| Fluxo | Header |
|-------|--------|
| Customer | `Authorization: Bearer <session.user.token>` |
| Worker | `Authorization: Bearer <worker_access_token>` |
| Payment token (test) | Bearer = payment token JWT |
| Catálogo público | Sem auth |

## Envelope de response

```ts
// Cliente api (axios direto)
response.data.content

// Cliente apiGateway
response.data  // wrapper { data: T }
```

## Variáveis de ambiente

| Variável | Uso |
|----------|-----|
| `NEXT_PUBLIC_ENVIRONMENT` | Ambiente (prod/hml/dev) |
| `NEXT_PUBLIC_MAIN_API_URL` | Base URL apiGateway |
| `NEXTAUTH_SECRET` | NextAuth |
| `GOOGLE_CLIENT_ID` | Google OAuth |
| `GOOGLE_CLIENT_SECRET` | Google OAuth |

## Integração externa: IOPay

| Ambiente | URL |
|----------|-----|
| prod | `https://api.iopay.com.br/api/v1/card/tokenize/token` |
| sandbox | `https://sandbox.api.iopay.com.br/api/v1/card/tokenize/token` |

Fluxo: `GET /payment/special-token` → IOPay tokenize → `POST /customer/add-credit-card`

## Índice de endpoints por domínio

| Domínio | Arquivo | Endpoints |
|---------|---------|-----------|
| Auth | [auth.md](./auth.md) | 2 |
| Party | [party.md](./party.md) | 11 |
| Store | [store.md](./store.md) | 1 |
| Customer | [customer.md](./customer.md) | 6 |
| Payment | [payment.md](./payment.md) | 10 |
| Payment Token | [payment-token.md](./payment-token.md) | 5 |
| Worker | [worker.md](./worker.md) | 3 |
| Promoter | [promoter.md](./promoter.md) | 2 |
| WebSocket | [websocket.md](./websocket.md) | 6 eventos |

**Total: ~35 endpoints REST + 1 IOPay + 6 eventos WebSocket**

## P0 vs completo

Endpoints do P0 documentados em [api-consumida-p0.md](../api-consumida-p0.md).

## Recomendações para novo repo

1. Unificar `api` + `apiGateway` em um client
2. Interceptor global para Bearer token (customer vs worker)
3. Tipar responses com Zod ou similar
4. Centralizar base URL e socket URL via env
