# Frontend P0 — Rotas, Estado e Componentes

Mapa técnico do frontend para implementação do escopo P0 no novo repositório.

## Rotas P0

| URL | Arquivo | Layout group | Auth |
|-----|---------|--------------|------|
| `/shopping/[partyId]` | `src/app/(party)/(old)/shopping/[partyId]/page.tsx` | `(party)` | Opcional (obrigatório para pagar) |
| `/cart` | `src/app/(party)/(old)/cart/page.tsx` | `(party)` | Opcional |
| `/checkout` | `src/app/(party)/(old)/checkout/page.tsx` | `(party)` | Obrigatório |
| `/api/auth/[...nextauth]` | `src/app/api/auth/[...nextauth]/route.ts` | — | NextAuth handler |

### Layout e providers

O grupo `(party)` monta todos os providers necessários:

```tsx
// src/app/(party)/layout.tsx
NextAuthProvider
  → ReduxProvider
    → GlobalProvider
      → AuthProvider
        → ShoppingCartProvider
          → InformationProvider
            → PaymentProvider
              → InviteProvider
                → {children}
```

## Redux Store (customer)

**Arquivo:** `src/app/store/store.ts`

| Slice | Arquivo | Estado inicial | Ações P0 |
|-------|---------|----------------|----------|
| `party` | `reducers/party/partySlice.ts` | `actualPartyId`, `products[]` | `setActualPartyId`, `setProducts` |
| `shoppingCart` | `reducers/shoppingCart/shoppingCartSlice.ts` | `[]` | `addProductToCart`, `removeProductFromCart`, `clearCart`, `setCartToSingleProduct`, `addManyProductToCart` |
| `payment` | `reducers/payment/paymentSlice.ts` | `installments: 1`, `loadingQrCode: false` | `setCard`, `updateInstallments`, `setQrCode`, `setPaymentTokenId`, `setLoadingQrCode` |
| `auth` | `reducers/auth/authSlice.ts` | `isAuthenticated` | Usado no `/cart` |
| `invite` | `reducers/invite/inviteSlice.ts` | — | Não usado no P0 |

### Selectors memoizados

| Selector | Arquivo | Uso |
|----------|---------|-----|
| `selectParty` | `selectors/party.selectors.ts` | Dados da festa |
| `selectActualPartyId` | `selectors/party.selectors.ts` | ID da festa ativa |
| `selectPartyProducts` | `selectors/party.selectors.ts` | Lista de produtos |
| `selectShoppingCart` | `selectors/shoppingCart.selectors.ts` | Itens do carrinho |
| `selectTotalPrice` | `selectors/shoppingCart.selectors.ts` | Soma de preços |
| `selectShoppingCartUrlString` | `selectors/shoppingCart.selectors.ts` | Serialização para URL pós-login |
| `selectPayment` | `selectors/payment.selectors.ts` | Estado de pagamento |
| `selectPaymentCard` | `selectors/payment.selectors.ts` | Cartão selecionado |
| `selectInstallments` | `selectors/payment.selectors.ts` | Número de parcelas |

## React Contexts (P0)

| Context | Arquivo | Responsabilidade no P0 |
|---------|---------|------------------------|
| `AuthProvider` | `contexts/auth.tsx` | Modais login/cadastro, `actualUserSection` |
| `PaymentProvider` | `contexts/payment.tsx` | Pilha de modais de pagamento, cartões, wallet defaults |
| `ShoppingCartProvider` | `contexts/shoppingCart.tsx` | Totais formatados, parcelas, `isEmpty` |
| `GlobalProvider` | `contexts/global.tsx` | `groupedPartyProducts`, `openPaymentModal` |
| `InformationProvider` | `contexts/information.tsx` | Dialog informativo de QR code no checkout |

### PaymentProvider — modais renderizados

No P0, apenas estes modais são relevantes:

| `modalContent` | Componente | Fluxo |
|----------------|------------|-------|
| `addCard` | `AddCardWalletModal` | Adicionar cartão |
| `authenticateCard` | `AuthenticateCardModal` | Verificar cartão |
| `confirmPayment` | `DefinePaymentModal` | Parcelas + gerar ficha |

Modais ignorados no P0: `buyInvite`, `choosePaymentMethod`, `confirm-payment-method`, `choose-payment-method-store`, `insufficient-balance`, `add-card-wallet`, `authenticate-card-wallet`.

### GlobalProvider — agrupamento de produtos

1. Lê `partyProducts` do Redux
2. Agrupa por `productType`
3. Ordena por histórico de compras (`localStorage.purchaseHistory`)
4. Expõe `groupedPartyProducts: Record<string, ProductProps[]>`

## Hooks de API (P0)

| Hook | Arquivo | Endpoints |
|------|---------|-----------|
| `useAddCard` | `api/hooks/add-card.hook.ts` | special-token → IOPay → add-credit-card |
| `useGetAllCards` | `api/hooks/get-all-cards.hook.ts` | get-all-credit-cards |
| `useGetWalletInfo` | `api/hooks/get-wallet-info.hook.ts` | get-customer-wallet-info |
| `useSetDefaultPaymentMethod` | `api/hooks/set-default-payment-method.hook.ts` | set-default-payment (indireto) |

## Clientes HTTP

### `api` — `src/utils/api/api.ts`

```ts
axios.create({ baseURL })  // hardcoded por ambiente
```

Usado para: party, payment-token, signin, authenticate-card.

### `apiGateway` — `src/app/api/gateway/api.gateway.ts`

```ts
axios.create({ baseURL: process.env.NEXT_PUBLIC_MAIN_API_URL })
```

Usado para: cartões, wallet, IOPay tokenization.

**Recomendação para novo repo:** unificar em um único client com interceptors para Bearer token.

## Integrações de terceiros

| Integração | Pacote / Arquivo | Uso no P0 |
|------------|------------------|-----------|
| Google OAuth | `next-auth` + `@react-oauth/google`* | Login |
| IOPay | `api.gateway.ts` (HTTP direto) | Tokenização de cartão |
| Socket.IO | `socket.io-client` | Status de pagamento no checkout |
| Toast | `react-toastify` | Feedback de erros e status |
| Forms | `react-hook-form` + `zod`/`yup` | CPF, telefone, cartão, centavos |

\* `@react-oauth/google` está no `package.json` mas o login usa `next-auth/providers/google`.

## Utilitários reutilizáveis

| Utilitário | Arquivo | Função |
|------------|---------|--------|
| `getMoneyFormatted` | `utils/currency/getMoneyFormatted.ts` | Formatação BRL |
| `getProductImage` | `utils/getProductImage.ts` | Imagem do produto por ID |
| `getCardBrandIcon` | `utils/getCardBrandIcon.ts` | Ícone da bandeira |
| `cpfValidator` | `utils/functions/cpfValidator.ts` | Validação de CPF |
| `getInterestTax` | `utils/installments/getInterestTax.ts` | Taxa de juros por parcela |
| `getTotalByInstallments` | `utils/installments/getTotalByInstallments.ts` | Total com juros |
| `getOurServiceTax` | `utils/installments/getOurServiceTax.ts` | Taxa de serviço (0 atualmente) |
| `useDebounce` | `utils/hooks/useDebounce.ts` | Debounce de UI |
| `isProdEnv` / `isHmlEnv` | `utils/env/` | Detecção de ambiente |

## Componentes base reutilizáveis

| Componente | Arquivo |
|------------|---------|
| `BasePage` | `components/base/BasePage.tsx` |
| `BaseFooter` | `components/base/BaseFooter.tsx` |
| `BaseBottomModal` | `components/base/BaseBottomModal.tsx` |
| `BaseButton` | `components/base/BaseButton.tsx` |
| `BaseLoadingAnimation` | `components/base/BaseLoadingAnimation.tsx` |
| `ModalHeader` | `components/modal/ModalHeader.tsx` |
| `GoToPartyHeader` | `components/headers/GoToPartyHeader.tsx` |
| `BackHeader` | `components/headers/BackHeader.tsx` |

## UI (shadcn/Radix)

Componentes em `src/components/ui/` usados no P0:
- `button`, `input`, `label`, `form`, `drawer`, `spinner`

## Variáveis de ambiente

| Variável | Obrigatória | Uso |
|----------|-------------|-----|
| `NEXT_PUBLIC_ENVIRONMENT` | Sim | `prod` / `hml` / dev |
| `NEXT_PUBLIC_MAIN_API_URL` | Sim | Base URL do apiGateway |
| `NEXTAUTH_SECRET` | Sim | NextAuth |
| `GOOGLE_CLIENT_ID` | Sim | Google OAuth |
| `GOOGLE_CLIENT_SECRET` | Sim | Google OAuth |

## Tipos TypeScript relevantes

**Arquivo:** `src/types/index.d.ts`

```ts
ProductProps          // produto do catálogo
ShoppingCartItemProps // { product, quantity }
CardData              // cartão salvo
IPaymentStatus        // waiting_payment | error_payment | paid
IServiceStatus        // generated | awaiting_service | in_service | service_done
```

**Arquivo:** `src/types/next-auth.d.ts` — extensão da session (ver [p0-autenticacao.md](./p0-autenticacao.md)).

## localStorage utilizado

| Chave | Onde | Uso |
|-------|------|-----|
| `partyId` | `checkout/page.tsx` | Recuperar festa ao recarregar checkout |
| `purchaseHistory` | `global.tsx` | Ordenar produtos por histórico de compra |

## Diagrama de dependências (P0)

```mermaid
flowchart TB
    subgraph pages [Páginas]
        Shopping["/shopping/partyId"]
        Cart["/cart"]
        Checkout["/checkout"]
    end

    subgraph contexts [Contexts]
        AuthCtx[AuthProvider]
        PayCtx[PaymentProvider]
        CartCtx[ShoppingCartProvider]
        GlobalCtx[GlobalProvider]
    end

    subgraph redux [Redux]
        PartySlice[party]
        CartSlice[shoppingCart]
        PaySlice[payment]
    end

    subgraph api [API]
        ApiClient[api]
        Gateway[apiGateway]
        Socket[Socket.IO]
    end

    Shopping --> PartySlice
    Shopping --> CartSlice
    Shopping --> AuthCtx
    Shopping --> PayCtx
    Shopping --> CartCtx
    Shopping --> GlobalCtx
    Shopping --> ApiClient

    Cart --> CartSlice
    Cart --> PayCtx

    Checkout --> PaySlice
    Checkout --> CartSlice
    Checkout --> Socket

    PayCtx --> Gateway
    PayCtx --> PaySlice
    AuthCtx --> ApiClient
```

## Checklist de implementação (novo repo)

### Infraestrutura
- [ ] Configurar auth (NextAuth ou equivalente) com Google OAuth
- [ ] Cliente HTTP unificado com interceptor Bearer
- [ ] Redux/Zustand para party, cart, payment (ou TanStack Query + estado local)
- [ ] Providers/contexts para modais

### Telas
- [ ] `/shopping/[partyId]` — catálogo + carrinho + footer
- [ ] `/checkout` — QR + socket + resumo
- [ ] Modais: login, cadastro, add card, authenticate, define payment

### Integrações
- [ ] Google OAuth → `POST /signin/google`
- [ ] IOPay tokenization flow
- [ ] Socket.IO no checkout com URL via env

### UX
- [ ] Preservar carrinho após login
- [ ] Loading states (catálogo, QR, pagamento)
- [ ] Toasts de erro e sucesso
- [ ] Validação CPF/telefone
