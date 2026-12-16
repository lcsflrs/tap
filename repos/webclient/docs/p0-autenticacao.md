# P0 — Autenticação (Login e Cadastro)

Fluxo de autenticação do cliente via Google OAuth, com complemento de cadastro quando dados estão pendentes.

## Visão geral

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant NextAuth
    participant TapAPI

    User->>Frontend: Clica em entrar
    Frontend->>NextAuth: signIn("google")
    NextAuth->>TapAPI: POST /signin/google
    TapAPI-->>NextAuth: JWT + user + status
    NextAuth-->>Frontend: session atualizada
    alt status = pendent
        Frontend->>User: PendentDataModal
        User->>Frontend: CPF + telefone
        Frontend->>TapAPI: POST /signin/pendent-data
        Frontend->>NextAuth: session.update()
    end
    Frontend->>User: status = ready
```

## Arquivos-fonte

| Arquivo | Papel |
|---------|-------|
| `src/app/api/auth/[...nextauth]/authOptions.ts` | Configuração NextAuth + callback que chama a API |
| `src/app/api/auth/[...nextauth]/route.ts` | Handler da rota `/api/auth/*` |
| `src/app/api/auth/[...nextauth]/provider.tsx` | `SessionProvider` do NextAuth |
| `src/contexts/auth.tsx` | Orquestra modais conforme `session.user.status` |
| `src/components/modal/Access/RegisterModal.tsx` | Modal "Entrar com Google" |
| `src/components/modal/Access/pendent-data.modal.tsx` | Modal de CPF e celular |
| `src/components/button/GoogleButton.tsx` | Botão que dispara `signIn("google")` |
| `src/types/next-auth.d.ts` | Extensão de tipos da session |

## Fluxo passo a passo

### 1. Usuário não autenticado tenta ação protegida

Na tela de shopping (`/shopping/[partyId]`), ao clicar em "Gerar Ficha" sem estar logado:

1. `handleOpenSignUpModal()` é chamado via `useAuthStore()`
2. `AuthProvider` exibe `RegisterModal` quando `modalContent === "signin"`

**Arquivo:** `src/app/(party)/(old)/shopping/[partyId]/page.tsx` (função `handleNavigate`)

### 2. Login com Google

1. Usuário clica em "Entrar com o Google" no `RegisterModal`
2. `GoogleButton` chama `signIn("google", { callbackUrl })`
3. `callbackUrl` inclui a URL atual + `?redirect-from-signin=true` + carrinho serializado (`spct`)

**Preservação do carrinho no redirect:**
- O `RegisterModal` monta `callbackUrl` com `shoppingCartUrlString` do Redux
- Formato: `&spct=[{"pId":123,"qtt":2}]`
- Após login, a página de shopping restaura itens via query param `spct`

### 3. Callback NextAuth → API Tap

No callback `session` do NextAuth (`authOptions.ts`):

```ts
POST /signin/google
Body: { email, fullName }
```

**Response esperada (`response.data.content`):**

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `token` | `string` | JWT para chamadas autenticadas |
| `user` | `object` | Dados do usuário (id, name, email, image) |
| `status` | `"pendent"` \| `"ready"` | Estado do cadastro |
| `pendent` | `string[]` | Campos faltantes |
| `hasCreditCard` | `boolean` | Se já possui cartão salvo |
| `hasIngressForPartiesIds` | `number[]` | Festas com ingresso |
| `partyPromoterIds` | `number[]` | Festas onde é promotor |
| `wasInvitedToPartiesIds` | `number[]` | Festas onde foi convidado |

Esses campos são mesclados em `session.user`.

### 4. Redirect pós-login

Após OAuth, se `redirect-from-signin=true`:

1. Shopping page remove o query param da URL
2. Se `status === "ready"` e carrinho não vazio → abre modal de pagamento
3. Caso contrário → reabre modal de login

### 5. Cadastro pendente (`status = "pendent"`)

`AuthProvider` detecta `session.user.status === "pendent"` e:

1. Define `modalContent = "pendent-data"`
2. Abre `PendentDataModal` automaticamente

**Formulário (`pendent-data.modal.tsx`):**

| Campo | Validação |
|-------|-----------|
| CPF (`document`) | 11 dígitos, validação de CPF (`cpfValidator`) |
| Celular (`phone`) | 11 dígitos |

**Submit:**

```ts
POST /signin/pendent-data
Headers: { Authorization: Bearer <token> }
Body: { document, phone }
```

Após sucesso:
1. `session.update()` — reexecuta callback do NextAuth
2. Fecha modal de pendent-data
3. Abre modal de pagamento (`setOpenPaymentModal(true)`)

### 6. Usuário pronto (`status = "ready"`)

- `modalContent` passa para `"ready"`
- Modais de auth fecham
- Usuário pode prosseguir com geração de ficha

## Shape da session (TypeScript)

Definido em `src/types/next-auth.d.ts`:

```ts
interface Session {
  user: {
    id: number;
    status: "pendent" | "ready";
    pendent: string[];
    token: string;
    hasCreditCard: boolean;
    hasIngressForPartiesIds: number[];
    partyPromoterIds: number[];
    wasInvitedToPartiesIds: number[];
  } & DefaultSession["user"];
}
```

## Variáveis de ambiente

| Variável | Obrigatória | Uso |
|----------|-------------|-----|
| `NEXTAUTH_SECRET` | Sim | Criptografia da session NextAuth |
| `GOOGLE_CLIENT_ID` | Sim | OAuth Google |
| `GOOGLE_CLIENT_SECRET` | Sim | OAuth Google |
| `NEXT_PUBLIC_ENVIRONMENT` | Sim | Seleção de base URL da API (`prod`/`hml`/dev) |

## Providers envolvidos

O layout do grupo `(party)` monta a árvore de providers:

```
NextAuthProvider
  └── ReduxProvider
        └── GlobalProvider
              └── AuthProvider          ← modais de login/cadastro
                    └── ShoppingCartProvider
                          └── PaymentProvider
```

**Arquivo:** `src/app/(party)/layout.tsx`

## Seção do usuário (`actualUserSection`)

`AuthProvider` rastreia em qual fluxo o usuário está, inferido pela URL:

| URL contém | `actualUserSection` |
|------------|---------------------|
| `invite` | `"invite"` |
| `shopping` | `"shopping"` |
| `store` | `"store"` |
| `wallet` | `"wallet"` |

No P0, o relevante é `"shopping"`. Isso afeta textos do `PendentDataModal` e redirecionamentos pós-autenticação de cartão.

## Critérios de aceite

- [ ] Usuário consegue iniciar login via Google a partir da tela de shopping
- [ ] Após login, o carrinho é preservado (via query param `spct`)
- [ ] Usuário com `status=pendent` vê modal de CPF/celular automaticamente
- [ ] Após completar cadastro, `session.user.status` passa para `ready`
- [ ] JWT (`session.user.token`) está disponível para chamadas autenticadas
- [ ] Link para política de privacidade (`/policy`) visível no modal de login

## Notas para o novo repositório

| Tópico | Recomendação |
|--------|--------------|
| NextAuth | Pode manter NextAuth v4/v5 ou migrar para Auth.js; o contrato com a API (`POST /signin/google`) permanece |
| Session callback | Hoje chama a API a cada `getSession()` — avaliar cache ou refresh token |
| Preservação de carrinho | Considerar localStorage em vez de query params |
| Erros | `authOptions.ts` engole erros no catch — implementar feedback ao usuário |
| Apple login | Código comentado no `RegisterModal` — não implementar no P0 |

## Endpoints consumidos

Ver detalhes em [api-consumida-p0.md](./api-consumida-p0.md#autenticação).
