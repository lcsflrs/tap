# Módulo: Autenticação

**Prioridade:** P0

Documentação expandida. Para o guia de implementação P0, ver [p0-autenticacao.md](../p0-autenticacao.md).

## Resumo

Autenticação de **clientes** via Google OAuth (NextAuth) com complemento de cadastro (CPF + celular) quando `status = "pendent"`.

> Workers têm auth separado — ver [gestao-operacional.md](./gestao-operacional.md).

## Personas

| Persona | Auth |
|---------|------|
| Cliente/convidado | Google OAuth → JWT Tap |
| Promotor | Mesmo auth de cliente |
| Worker | Login por código de acesso (JWT separado) |

## Fluxo

Ver diagrama em [p0-autenticacao.md](../p0-autenticacao.md).

## Arquivos-fonte

| Arquivo | Função |
|---------|--------|
| `src/app/api/auth/[...nextauth]/authOptions.ts` | Config NextAuth + callback API |
| `src/app/api/auth/[...nextauth]/route.ts` | Handler `/api/auth/*` |
| `src/app/api/auth/[...nextauth]/provider.tsx` | SessionProvider |
| `src/contexts/auth.tsx` | Modais login/cadastro |
| `src/components/modal/Access/RegisterModal.tsx` | Modal "Entrar com Google" |
| `src/components/modal/Access/pendent-data.modal.tsx` | CPF + celular |
| `src/components/button/GoogleButton.tsx` | Botão OAuth |
| `src/types/next-auth.d.ts` | Tipos da session |

## Session do usuário

```ts
session.user: {
  id: number;
  status: "pendent" | "ready";
  pendent: string[];
  token: string;                    // JWT para API
  hasCreditCard: boolean;
  hasIngressForPartiesIds: number[];
  partyPromoterIds: number[];
  wasInvitedToPartiesIds: number[];
  name, email, image              // DefaultSession
}
```

## Seções do usuário (`actualUserSection`)

Inferido pela URL em `auth.tsx`:

| URL contém | Seção |
|------------|-------|
| `invite` | `invite` |
| `shopping` | `shopping` |
| `store` | `store` |
| `wallet` | `wallet` |

Afeta textos e redirecionamentos pós-cadastro.

## Preservação de estado no login

O `RegisterModal` inclui carrinho na `callbackUrl`:
```
?redirect-from-signin=true&spct=[{"pId":123,"qtt":2}]
```

## Env vars

| Variável | Uso |
|----------|-----|
| `NEXTAUTH_SECRET` | Criptografia session |
| `GOOGLE_CLIENT_ID` | OAuth |
| `GOOGLE_CLIENT_SECRET` | OAuth |

## API

| Método | Endpoint | Doc |
|--------|----------|-----|
| POST | `/signin/google` | [api/auth.md](../api/auth.md) |
| POST | `/signin/pendent-data` | [api/auth.md](../api/auth.md) |

## Decisões para novo repo

- Avaliar NextAuth v5 / Auth.js vs solução custom
- Cache do callback session (hoje chama API a cada `getSession()`)
- Substituir preservação de carrinho via URL por localStorage
- Tratar erros do callback (hoje engolidos no catch)
