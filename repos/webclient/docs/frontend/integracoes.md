# Frontend — Integrações de Terceiros

## Google OAuth (P0)

| Item | Detalhe |
|------|---------|
| **Pacote** | `next-auth` v4 + `next-auth/providers/google` |
| **Config** | `authOptions.ts` |
| **Fluxo** | `signIn("google")` → callback → `POST /signin/google` |
| **Env** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET` |

> `@react-oauth/google` está no `package.json` mas **não é usado** no código.

## IOPay — Tokenização de cartão (P0)

| Item | Detalhe |
|------|---------|
| **Arquivo** | `src/app/api/gateway/api.gateway.ts` |
| **Fluxo** | special-token → POST IOPay → add-credit-card |
| **URLs** | prod: `api.iopay.com.br` / sandbox: `sandbox.api.iopay.com.br` |
| **Script antifraud** | `IOPayScript.tsx` — **comentado** |

Dados enviados à IOPay: `holder_name`, `card_number`, `expiration_month/year`, `security_code`.

## Socket.IO (P0–P3)

| Item | Detalhe |
|------|---------|
| **Pacote** | `socket.io-client` v4 |
| **Usos** | Checkout fichas (P0), checkout store (P2), fila montador (P3) |
| **Auth** | `{ auth: { token } }` em fluxos de customer |
| **Problema** | URL hardcoded em várias telas |

Ver [api/websocket.md](../api/websocket.md).

## Analytics (P3)

Configurados em `src/app/layout.tsx`:

| Serviço | Uso |
|---------|-----|
| Google Analytics | `gtag` script |
| Microsoft Clarity | Script de heatmap/session recording |

## Formulários

| Lib | Uso |
|-----|-----|
| `react-hook-form` | Todos os forms |
| `zod` + `@hookform/resolvers` | PendentDataModal |
| `yup` + `@hookform/resolvers` | Auth card, worker login |

## UI / Animação

| Lib | Uso |
|-----|-----|
| Tailwind CSS 4 | Estilização |
| Radix UI | Primitivos (dialog, label, slot) |
| shadcn/ui | Componentes em `components/ui/` |
| Framer Motion | Animações |
| `react-toastify` | Toasts |
| `react-collapsible` | Seções expansíveis |
| `react-spring-bottom-sheet` | Bottom sheets (legado) |
| `vaul` | Drawer |

## Outros

| Lib | Uso |
|-----|-----|
| `jwt-decode` | Decodificar JWT de worker |
| `qrcode` / `qrcode.react` | Geração de QR (parcialmente usado) |
| `@yudiel/react-qr-scanner` | Scanner QR (management) |
| `date-fns` + `ptBR` | Formatação de datas |
| `culori` | Manipulação de cores (tema) |

## Env vars completas

| Variável | Integração |
|----------|------------|
| `NEXT_PUBLIC_ENVIRONMENT` | API base URL |
| `NEXT_PUBLIC_MAIN_API_URL` | apiGateway |
| `NEXTAUTH_SECRET` | NextAuth |
| `GOOGLE_CLIENT_ID` | Google OAuth |
| `GOOGLE_CLIENT_SECRET` | Google OAuth |

## Recomendações para novo repo

1. IOPay: avaliar SDK oficial vs HTTP direto
2. Socket: env var dedicada, hook compartilhado
3. Analytics: carregar apenas em prod
4. Consolidar zod (remover yup)
5. Avaliar `@react-oauth/google` vs NextAuth para simplificar
