# API — Payment

## GET /payment/special-token

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Prioridade** | P0 |
| **Chamado por** | `api.gateway.ts` → `add-card.hook.ts` |

Retorna token IOPay para tokenização de cartão.

**Response:** `content.specialToken`

---

## POST /payment/authenticate-card

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P0 |
| **Chamado por** | `AuthenticateCardModal.tsx`, `authenticate-card-wallet.modal.tsx` |

Verificação por micro-cobrança.

**Request:** `{ centsAmount: number, creditCardId: number }`
**Response:** `content.creditCard` (com `authenticated: true`)
**Erro 401:** valor incorreto

---

## POST /payment/pix-transactions

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P1 |
| **Chamado por** | `create-pix-transaction.hook.ts` |

Recarga de saldo na wallet.

**Request:** `{ amountInCents: number }`
**Response:** dados PIX (qrCode, emv, transactionId, expirationDate)

---

## POST /payment/ingress-pix-transactions

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P1 |
| **Chamado por** | `ChoosePaymentMethodModal.tsx` |

PIX para compra de ingresso.

**Request:** `{ partyId: number }`

---

## POST /payment/get-pix-status

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P1 |
| **Chamado por** | `qrcode-balance.modal.tsx`, `qrcode-buy-ingress.modal.tsx` |

Polling de status PIX.

**Request:** `{ transactionId: string, partyId?: number }`
**Response:** `{ pixStatus: string }`

---

## GET /payment/get-customer-wallet-info

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P1 |
| **Chamado por** | `get-wallet-info.hook.ts`, `balance-payment.ts`, `choose-payment-method-store.modal` |

**Response:** `{ balance: number, defaultPaymentMethod: "card"|"balance"|null }`

---

## POST /payment/buy-ingress/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P1 |
| **Chamado por** | `BuyInviteModal.tsx` |

Compra de ingresso com cartão.

---

## POST /payment/buy-event-ingress/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P1 |
| **Chamado por** | `BuyInviteModal.tsx` (quando `partyId === 3`) |

Variante de compra de ingresso para eventos específicos.

---

## POST /payment/buy-ingress-pix/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma (no código) |
| **Prioridade** | P3 |
| **Chamado por** | `IngressViaPixModal.tsx` |

Ingresso via PIX (fluxo management).

---

## POST /payment/read-qrcode

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (worker ou payment token) |
| **Prioridade** | P3 |
| **Chamado por** | `processing/services/read-payment-token.ts` (GET na versão test) |

Lê dados do QR code / payment token.

---

## POST /payment/get-products-by-token

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (worker ou payment token) |
| **Prioridade** | P3 |
| **Chamado por** | `processing/services/get-products-by-token.ts` (GET na versão test) |

Produtos associados ao token.

---

## IOPay (externo)

Ver [README.md](./README.md#integração-externa-iopay).
