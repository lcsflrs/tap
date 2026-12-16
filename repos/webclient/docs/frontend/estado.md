# Frontend — Estado (Redux e Contexts)

## Redux Store — Customer

**Arquivo:** `src/app/store/store.ts`
**Usado por:** `(party)`, `(store)`

| Slice | Arquivo | Estado | Ações principais |
|-------|---------|--------|------------------|
| `party` | `reducers/party/partySlice.ts` | `actualPartyId`, `actualShopId`, `products[]`, `favoriteProducts[]`, `hasIngress` | `setActualPartyId`, `setActualShopId`, `setProducts`, `setHasIngress` |
| `shoppingCart` | `reducers/shoppingCart/shoppingCartSlice.ts` | `ShoppingCartItemProps[]` | `addProductToCart`, `removeProductFromCart`, `clearCart`, `setCartToSingleProduct`, `addManyProductToCart` |
| `payment` | `reducers/payment/paymentSlice.ts` | `card`, `cards[]`, `installments`, `qrCode`, `loadingQrCode`, `paymentTokenId`, `orderId`, `jwtToken` | `setCard`, `updateInstallments`, `setQrCode`, `setPaymentTokenId`, `setOrderId` |
| `auth` | `reducers/auth/authSlice.ts` | `isAuthenticated` | — |
| `invite` | `reducers/invite/inviteSlice.ts` | `partyId`, invite state | Usado em convites (P1) |

### Selectors memoizados

`src/app/store/selectors/` — `party.selectors`, `shoppingCart.selectors`, `payment.selectors`

## Redux Store — Management

**Arquivo:** `src/app/(management)/store/store.ts`
**Usado por:** `(management)`

| Slice | Arquivo | Estado |
|-------|---------|--------|
| `auth` | `reducers/auth/authSlice.ts` | Worker JWT, `id`, `name`, `partyId`, `type`, `place` |
| `party` | `reducers/party/partySlice.ts` | `products[]` |
| `order` | `reducers/orderSlice/orderSlice.ts` | Pedido do caixa (produtos, pulseira) |

Worker token também em `localStorage.worker_access_token`.

## React Contexts (7)

| Context | Arquivo | Responsabilidade |
|---------|---------|------------------|
| `AuthProvider` | `contexts/auth.tsx` | Modais login/cadastro, `actualUserSection` |
| `PaymentProvider` | `contexts/payment.tsx` | Pilha de modais de pagamento, cartões, defaults, toast animado |
| `ShoppingCartProvider` | `contexts/shoppingCart.tsx` | Totais formatados, parcelas, `isEmpty`, URL do carrinho |
| `GlobalProvider` | `contexts/global.tsx` | `groupedPartyProducts`, `openPaymentModal`, `purchaseHistory` |
| `InformationProvider` | `contexts/information.tsx` | Dialogs informativos (QR, parcelas) |
| `InviteProvider` | `contexts/invite.tsx` | Modais de convite (P1) |
| `CashierProvider` | `contexts/cashier.tsx` | Estado do caixa, pulseira (P3) |

### PaymentProvider — modais

| `modalContent` | Componente | Prioridade |
|----------------|------------|------------|
| `addCard` | `AddCardWalletModal` | P0 |
| `confirmPayment` | `DefinePaymentModal` | P0 |
| `authenticateCard` | `AuthenticateCardModal` | P0 |
| `choosePaymentMethod` | `ChoosePaymentMethodModal` | P1 |
| `buyInvite` | `BuyInviteModal` | P1 |
| `confirm-payment-method` | `ConfirmPaymentMethodModal` | P2 |
| `choose-payment-method-store` | `ChoosePaymentMethodStoreModal` | P2 |
| `insufficient-balance` | `InsufficientBalanceModal` | P2 |
| `add-card-wallet` | `AddCardWalletModal` | P1 |
| `authenticate-card-wallet` | `AuthenticateCardWalletModal` | P1 |

## Hooks de API

`src/app/api/hooks/`:

| Hook | Endpoints |
|------|-----------|
| `useAddCard` | special-token → IOPay → add-credit-card |
| `useGetAllCards` | get-all-credit-cards |
| `useGetWalletInfo` | get-customer-wallet-info |
| `useSetDefaultPaymentMethod` | set-default-payment |
| `useCreatePixTransaction` | pix-transactions |
| `useGetCustomerSalesHistory` | customer-sales-history |
| `useBalancePayment` | wallet + create-order |

## localStorage

| Chave | Uso |
|-------|-----|
| `partyId` | Recuperar festa no checkout |
| `purchaseHistory` | Ordenar produtos por histórico |
| `worker_access_token` | Auth de worker |

## Diagrama

```mermaid
flowchart TB
    subgraph customerStore [Redux Customer]
        party[party]
        cart[shoppingCart]
        pay[payment]
        auth[auth]
        invite[invite]
    end

    subgraph mgmtStore [Redux Management]
        wauth[auth]
        wparty[party]
        order[order]
    end

    subgraph contexts [Contexts]
        AuthCtx[AuthProvider]
        PayCtx[PaymentProvider]
        CartCtx[ShoppingCartProvider]
        GlobalCtx[GlobalProvider]
    end

    PayCtx --> pay
    PayCtx --> cart
    CartCtx --> cart
    GlobalCtx --> party
    AuthCtx --> auth
```

## Recomendações para novo repo

- Avaliar Zustand ou TanStack Query em vez de Redux para estado server
- Manter contexts apenas para orquestração de modais
- Unificar os dois Redux stores ou isolar management em app separado
