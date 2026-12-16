# Modelos de Dados

Tipos extraídos de `src/types/`, DTOs e Redux slices.

## ProductProps

```ts
{
  id: number;
  productId: number;
  name: string;
  price: number;
  containerType: string;
  dosage: string;
  currency: string;
  productType: string;  // categoria para agrupamento
  image?: StaticImageData;
}
```

**Arquivo:** `src/types/index.d.ts`

## ShoppingCartItemProps

```ts
{ product: ProductProps; quantity: number }
```

## CardData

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

## Session User (NextAuth)

```ts
{
  id: number;
  status: "pendent" | "ready";
  pendent: string[];
  token: string;
  hasCreditCard: boolean;
  hasIngressForPartiesIds: number[];
  partyPromoterIds: number[];
  wasInvitedToPartiesIds: number[];
  name?: string;
  email?: string;
  image?: string;
}
```

**Arquivo:** `src/types/next-auth.d.ts`

## IPaymentToken

```ts
{
  id: string;
  qrcode: string;
  products: IProduct[];
  paymentStatus: IPaymentStatus;
  serviceStatus: IServiceStatus;
  party: IParty;
  partyId: number;
  attendantName?: string;
  attendantId?: number;
  createdAt: Date;
  payedAt?: Date;
  user: IUser;
  cardToken: string;
  installments: number;
  amount: number;
}
```

## IWorker

```ts
{
  id: number;
  name: string;
  type: string;  // CASHIER | MOUNTER | READER | MANAGER
  token: string;
  qrCode: string;
}
```

## Enums e status

### IPaymentStatus
`"waiting_payment" | "error_payment" | "paid"`

### IServiceStatus
`"generated" | "awaiting_service" | "in_service" | "service_done"`

### EnumWorkerType
`READER | MOUNTER | MANAGER | CASHIER`

**Arquivo:** `src/types/worker-type.enum.ts`

### SalesStatus (DTO)
`"paid" | "refunded"`

## Sale (histórico de compras)

```ts
{
  id: number;
  storeId: number;
  shopId: number;
  paymentMethodId: number;
  status: "paid" | "refunded";
  totalInCents: number;
  installments: number;
  interestInCents?: number;
  paidAt: string;
  refundedAt?: string;
  transactionId?: string;
  products: {
    id: number;
    name: string;
    productId: number;
    quantity: number;
    priceInCents: number;
    totalInCents: number;
  }[];
}
```

**Arquivo:** `api.gateway.dto.ts`, `src/types/index.d.ts`

## CustomerPixTransactionDTO

```ts
{
  customerId: number;
  transactionId: string;
  referenceId: string;
  status: string;
  expirationDate: string;
  pixKey: string;
  pixQrCode: string;
  pixEmv: string;
  amountInCents: number;
  description: string;
}
```

## GetWalletInfoDTO

```ts
{ balance: number; defaultPaymentMethod: "card" | "balance" | null }
```

## PurchaseHistory (localStorage)

```ts
{
  [category: string]: {
    total: number;
    products: { [productId: number]: number }
  }
}
```

Usado para ordenar produtos por frequência de compra.

## Redux state shapes

### partySlice
```ts
{ actualPartyId?, actualShopId?, products[], favoriteProducts[], hasIngress }
```

### paymentSlice
```ts
{ card?, cards[], installments, qrCode?, loadingQrCode, paymentTokenId?, orderId?, jwtToken? }
```

### Worker authSlice (management)
```ts
{ id, name, partyId, type, place?, token, isAuthenticated }
```

### orderSlice (management)
```ts
{ products: OrderItem[], braceletNumber? }
```

## Response envelope

```ts
// api client
{ content: T }

// apiGateway
{ data: T }
```
