# API — Customer

## POST /customer/create-order

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Prioridade** | P2 |
| **Chamado por** | `confirm-payment-method.modal.tsx`, `balance-payment.ts` |

Cria pedido na loja (cartão ou saldo).

---

## GET /customer/get-all-credit-cards/

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P0 (indireto) / P1 |
| **Chamado por** | `get-all-cards.hook.ts` |

**Response:** `{ creditCards: CardData[], defaultCardId: string }`

---

## GET /customer/default-credit-card

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P0 |
| **Chamado por** | `DefinePaymentModal`, `ChoosePaymentMethodModal`, `confirm-payment-method.modal` |

**Response:** `{ defaultCreditCard: CardData }`

---

## POST /customer/add-credit-card

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P0 |
| **Chamado por** | `add-card.hook.ts` |

Salva cartão tokenizado (após IOPay).

**Response:** `{ creditCard: CardData }`

---

## POST /customer/set-default-payment

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P1 |
| **Chamado por** | `set-default-payment-method.hook.ts` |

**Request:**
```json
{ "cardId": "string|null", "paymentMethod": "card"|"balance" }
```

---

## POST /customer/customer-sales-history

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer |
| **Prioridade** | P1 |
| **Chamado por** | `get-customer-sales-history.hook.ts` |

**Request:** `{ customerId: number }`

**Response:** lista de vendas com produtos, status, parcelas. Ver `CustomerSalesHistoryDTO` em `api.gateway.dto.ts`.
