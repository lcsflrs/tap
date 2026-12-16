# API — Payment Token

Entidades de ficha (QR code) para consumo no bar.

## POST /payment-token/create

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Prioridade** | P0 |
| **Chamado por** | `DefinePaymentModal.tsx`, `PaymentTokenCard.tsx` |

**Request:**
```json
{
  "products": [{ "code": 123, "quantity": 2, "amount": 15.0, "name": "Cerveja" }],
  "partyId": 1,
  "installments": 1
}
```

**Response:**
```json
{
  "qrCode": "<html/svg>",
  "paymentTokenId": 456
}
```

---

## POST /payment-token/cashier-create

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P3 |
| **Chamado por** | `CashierChooseMethodModal.tsx` |

Caixa cria token para cliente (com pulseira).

**Request:** produtos + partyId + dados da pulseira (conforme modal).

---

## GET /payment/read-qrcode

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (payment token JWT) |
| **Prioridade** | P3 |
| **Status** | `teste` |
| **Chamado por** | `(test)/processing/services/read-payment-token.ts` |

Versão test usa GET; versão worker usa POST.

---

## POST /payment/read-qrcode

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (worker JWT) |
| **Prioridade** | P3 |
| **Chamado por** | `worker/processing/services/read-payment-token.ts` |

---

## GET /payment/get-products-by-token

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (payment token) |
| **Prioridade** | P3 |
| **Status** | `teste` |
| **Chamado por** | `(test)/processing/services/get-products-by-token.ts` |

---

## POST /payment/get-products-by-token

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (worker JWT) |
| **Prioridade** | P3 |
| **Chamado por** | `worker/processing/services/get-products-by-token.ts` |
