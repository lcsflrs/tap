# Módulo: Loja e Carteira Digital

**Prioridade:** P1 (wallet) / P2 (store)

## Resumo

Dois fluxos relacionados mas distintos:

1. **Store** — catálogo por `shopId`, checkout com cartão ou saldo
2. **Wallet** — carteira digital com saldo, adicionar fundos via PIX, gerenciar cartões

## Rotas

| URL | Arquivo | Prioridade | Função |
|-----|---------|------------|--------|
| `/store/products/[shopId]` | `(store)/store/products/[shopId]/page.tsx` | P2 | Catálogo da loja |
| `/store/checkout` | `(store)/store/checkout/page.tsx` | P2 | Checkout com QR/socket |
| `/store/wallet` | `(store)/store/wallet/page.tsx` | P1 | Carteira digital |

## Store — Catálogo (`/store/products/[shopId]`)

### Diferenças vs shopping (fichas)

| Aspecto | Shopping (fichas) | Store |
|---------|-------------------|-------|
| ID | `partyId` | `shopId` |
| Endpoint | `GET /party/{partyId}` | `GET /store/shop-catalog/{shopId}` |
| Checkout | Payment token + QR | Order + socket `update_order` |
| Pagamento saldo | Não | Sim (`useBalancePayment`) |
| UI carrinho | Footer fixo | `CartPopup` + `ButtonCart` |

### Fluxo

1. `setActualShopId(shopId)`
2. `GET /store/shop-catalog/{shopId}` → produtos
3. Adicionar ao carrinho (mesmo Redux `shoppingCart`)
4. "Finalizar" → modais de pagamento store
5. `POST /customer/create-order` → `/store/checkout`

### Modais store

| `modalContent` | Componente |
|----------------|------------|
| `confirm-payment-method` | `confirm-payment-method.modal` |
| `choose-payment-method-store` | `choose-payment-method-store.modal` |
| `insufficient-balance` | `insufficient-balance.modal` |

### Pagamento com saldo

Hook `useBalancePayment`:
1. `GET /payment/get-customer-wallet-info` — verifica saldo
2. Se suficiente: `POST /customer/create-order` com `paymentMethod: "balance"`
3. Se insuficiente: `InsufficientBalanceModal`

## Store — Checkout (`/store/checkout`)

Similar ao checkout de fichas, mas:

| Aspecto | Fichas | Store |
|---------|--------|-------|
| Socket event | `update_payment_token` | `update_order` |
| Emit | `check_payment_token` | `check_payment_token` (com `orderId`) |
| Redux | `paymentTokenId` | `orderId`, `jwtToken` |

## Wallet (`/store/wallet`)

### Funcionalidades

| Feature | Componente/Hook |
|---------|-----------------|
| Exibir saldo | `useGetWalletInfo` |
| Adicionar saldo (PIX) | `AddBalanceModal` → `useCreatePixTransaction` |
| QR PIX recarga | `qrcode-balance.modal` |
| Gerenciar cartões | `payment-method-wallet` |
| Histórico de compras | `customer-sales-history` → `useGetCustomerSalesHistory` |
| Adicionar cartão | Modal `add-card-wallet` |
| Autenticar cartão | Modal `authenticate-card-wallet` |

### Adicionar saldo via PIX

1. `POST /payment/pix-transactions` — `{ amountInCents }`
2. Exibe QR em `qrcode-balance.modal`
3. Polling: `POST /payment/get-pix-status`

### Histórico

```ts
POST /customer/customer-sales-history
Body: { customerId }
```

Retorna vendas com produtos, status (`paid`/`refunded`), parcelas.

## API

| Método | Endpoint | Doc |
|--------|----------|-----|
| GET | `/store/shop-catalog/{shopId}` | [api/store.md](../api/store.md) |
| POST | `/customer/create-order` | [api/customer.md](../api/customer.md) |
| GET | `/payment/get-customer-wallet-info` | [api/payment.md](../api/payment.md) |
| POST | `/payment/pix-transactions` | [api/payment.md](../api/payment.md) |
| POST | `/payment/get-pix-status` | [api/payment.md](../api/payment.md) |
| POST | `/customer/customer-sales-history` | [api/customer.md](../api/customer.md) |
| POST | `/customer/set-default-payment` | [api/customer.md](../api/customer.md) |
| GET | `/customer/get-all-credit-cards/` | [api/customer.md](../api/customer.md) |

## Estado

Reutiliza customer Redux store (`party`, `shoppingCart`, `payment`).
`actualShopId` em `partySlice` (vs `actualPartyId` no shopping).

## Critérios de aceite

- [ ] Catálogo store carrega por shopId
- [ ] Checkout com cartão gera order e confirma via socket
- [ ] Pagamento com saldo funciona quando há fundos
- [ ] Wallet exibe saldo e permite recarga PIX
- [ ] Histórico de compras listado corretamente
