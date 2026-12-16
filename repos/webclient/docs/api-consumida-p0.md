# API Consumida pelo P0

Referência de como o frontend P0 consome a API Tap existente. **Não é spec de backend** — documenta apenas o que o código atual chama.

> Para o inventário completo (~35 endpoints), ver [api/README.md](./api/README.md).

## Configuração

### Base URLs

| Cliente | Arquivo | Base URL |
|---------|---------|----------|
| `api` | `src/utils/api/api.ts` | Hardcoded por `NEXT_PUBLIC_ENVIRONMENT` |
| `apiGateway` | `src/app/api/gateway/api.gateway.ts` | `NEXT_PUBLIC_MAIN_API_URL` |

| Ambiente | URL (`api`) |
|----------|-------------|
| `prod` | `https://api.tapapp.com.br` |
| `hml` | `https://hml.api.tapapp.com.br` |
| dev (default) | `http://localhost:5000` |

> **Atenção:** Os dois clientes podem apontar para hosts diferentes se env vars não estiverem sincronizadas. No novo repo, unificar em um único client.

### Autenticação

| Fluxo | Header |
|-------|--------|
| Customer (após login) | `Authorization: Bearer <session.user.token>` |
| Catálogo party | Sem auth |
| NextAuth callback | Sem auth (server-side) |

### Envelope de response

Padrão observado:

```ts
{ content: T }           // cliente api (axios direto)
{ data: T }              // cliente apiGateway (DTOs)
```

---

## Autenticação

### POST /signin/google

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Chamado por** | `src/app/api/auth/[...nextauth]/authOptions.ts` (server-side, callback session) |
| **Quando** | Após OAuth Google, a cada `getSession()` / `session.update()` |

**Request:**
```json
{
  "email": "user@email.com",
  "fullName": "Nome do Usuário"
}
```

**Response (`content`):**
```json
{
  "token": "jwt...",
  "user": { "id": 1, "name": "...", "email": "...", "image": "..." },
  "status": "pendent",
  "pendent": ["document", "phone"],
  "hasCreditCard": false,
  "hasIngressForPartiesIds": [],
  "partyPromoterIds": [],
  "wasInvitedToPartiesIds": []
}
```

---

### POST /signin/pendent-data

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Chamado por** | `src/components/modal/Access/pendent-data.modal.tsx` |
| **Quando** | Submit do formulário de CPF/celular |

**Request:**
```json
{
  "document": "12345678901",
  "phone": "11999999999"
}
```

**Pós-sucesso:** `session.update()` para recarregar dados do usuário.

---

## Catálogo

### GET /party/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Chamado por** | `src/app/(party)/(old)/shopping/[partyId]/page.tsx` |
| **Quando** | Mount da página de shopping |

**Response usada:**
```ts
response.data.content.party.stock  // ProductProps[]
```

**Shape de produto (`ProductProps`):**
```ts
{
  id: number;
  productId: number;
  name: string;
  price: number;
  containerType: string;
  dosage: string;
  currency: string;
  productType: string;  // usado para agrupar categorias
}
```

---

## Payment Token (Fichas)

### POST /payment-token/create

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Chamado por** | `DefinePaymentModal.tsx`, `PaymentTokenCard.tsx` |
| **Quando** | Usuário clica "Gerar Ficha" |

**Request:**
```json
{
  "products": [
    {
      "code": 123,
      "quantity": 2,
      "amount": 15.00,
      "name": "Cerveja"
    }
  ],
  "partyId": 1,
  "installments": 1
}
```

**Response usada:**
```ts
response.data.content.qrCode          // string HTML/SVG do QR
response.data.content.paymentTokenId  // number — usado no WebSocket
```

---

## Pagamento (cartão)

### GET /payment/special-token

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Chamado por** | `api.gateway.ts` → `add-card.hook.ts` |
| **Quando** | Antes de tokenizar cartão na IOPay |

**Response usada:**
```ts
response.data.content.specialToken  // string
```

---

### POST IOPay — Tokenização de cartão (externo)

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (special token) |
| **Chamado por** | `api.gateway.ts` → `add-card.hook.ts` |
| **URL prod** | `https://api.iopay.com.br/api/v1/card/tokenize/token` |
| **URL sandbox** | `https://sandbox.api.iopay.com.br/api/v1/card/tokenize/token` |

**Request:**
```json
{
  "holder_name": "NOME NO CARTAO",
  "card_number": "4111111111111111",
  "expiration_month": "12",
  "expiration_year": "28",
  "security_code": "123"
}
```

**Response mapeada:**
```ts
{ token: response.data.id, id: response.data.card.id, ...response.data.card }
```

---

### POST /customer/add-credit-card

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Chamado por** | `api.gateway.ts` → `add-card.hook.ts` |
| **Quando** | Após tokenização IOPay |

**Request:** objeto do cartão tokenizado (spread do response IOPay)

**Response usada:**
```ts
response.data.creditCard  // CardData
```

---

### GET /customer/default-credit-card

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Chamado por** | `DefinePaymentModal.tsx` |
| **Quando** | Abertura do modal de confirmação de pagamento |

**Response usada:**
```ts
response.data.defaultCreditCard  // CardData
```

**Shape `CardData`:**
```ts
{
  id: number;
  cardId: string;
  cardToken: string;
  first4Digits: string;
  last4Digits: string;
  cardBrand: string;
  expirationMonth: string;
  expirationYear: string;
  holderName: string;
  authenticated: boolean;
}
```

---

### GET /customer/get-all-credit-cards/

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Chamado por** | `get-all-cards.hook.ts` (via `PaymentProvider`) |
| **Quando** | Mount do `PaymentProvider` |

**Response usada:**
```ts
response.data.creditCards     // CardData[]
response.data.defaultCardId   // string
```

---

### GET /payment/get-customer-wallet-info

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Chamado por** | `get-wallet-info.hook.ts` (via `PaymentProvider`) |
| **Quando** | Mount do `PaymentProvider` — carrega método de pagamento padrão |

**Response usada:**
```ts
response.data.balance              // number
response.data.defaultPaymentMethod // "card" | "balance" | null
```

> Usado indiretamente no P0 para definir `defaultPaymentMethod` no context. Pagamento com saldo nas fichas não está implementado no fluxo shopping atual.

---

### POST /payment/authenticate-card

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Chamado por** | `AuthenticateCardModal.tsx` |
| **Quando** | Usuário confirma valor da micro-cobrança |

**Request:**
```json
{
  "centsAmount": 123,
  "creditCardId": 456
}
```

**Response usada:**
```ts
data.content.creditCard  // CardData com authenticated: true
```

**Erro 401:** exibe "Valor inválido" no formulário.

---

## WebSocket (Socket.IO)

### Conexão

```ts
io(baseURL, {
  auth: { token: session.user.token }
})
```

**Arquivo:** `src/app/(party)/(old)/checkout/page.tsx`

> **Bug conhecido:** URL hardcoded como `https://hml.api.tapapp.com.br/` independente do ambiente.

### Eventos

#### Client → Server: `check_payment_token`

| Campo | Valor |
|-------|-------|
| **Payload** | `paymentTokenId` (number) |
| **Quando** | Evento `connect` do socket |

#### Server → Client: `update_payment_token`

| Campo | Valor |
|-------|-------|
| **Payload** | `"processing"` \| `"paid"` \| outros |
| **Quando** | Backend atualiza status do payment token |

**Ações no frontend:**

| Status | UI |
|--------|-----|
| `processing` | Toast loading "Processando pagamento..." |
| `paid` | Toast success "Pagamento autorizado!" |

---

## Resumo por fluxo

| Fluxo | Endpoints |
|-------|-----------|
| Login | `POST /signin/google` |
| Cadastro | `POST /signin/pendent-data` |
| Catálogo | `GET /party/{partyId}` |
| Gerar ficha | `POST /payment-token/create` |
| Adicionar cartão | `GET /payment/special-token` → IOPay → `POST /customer/add-credit-card` |
| Confirmar pagamento | `GET /customer/default-credit-card` |
| Autenticar cartão | `POST /payment/authenticate-card` |
| Status pagamento | WebSocket `check_payment_token` + `update_payment_token` |

**Total: 8 endpoints REST + 1 externo (IOPay) + 2 eventos WebSocket**
