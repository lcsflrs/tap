# Módulo: Fichas (Shopping e Checkout)

**Prioridade:** P0

Documentação expandida. Para implementação P0, ver [p0-fichas.md](../p0-fichas.md).

## Resumo

Cliente autenticado navega o catálogo da festa, monta carrinho, define pagamento (cartão + parcelas) e gera um **payment token** com QR code. Pagamento confirmado via WebSocket.

## Rotas

| URL | Arquivo | Status |
|-----|---------|--------|
| `/shopping/[partyId]` | `(old)/shopping/[partyId]/page.tsx` | `legado` |
| `/cart` | `(old)/cart/page.tsx` | `legado` |
| `/checkout` | `(old)/checkout/page.tsx` | `legado` |
| `/fast-shopping/[partyId]` | `(test)/fast-shopping/[partyId]/page.tsx` | `teste` |

## Fluxos de compra

### Fluxo A — Carrinho completo (principal)

Shopping → adicionar produtos → "Gerar Ficha" → modais de pagamento → `POST /payment-token/create` → checkout QR

### Fluxo B — Compra rápida (`PaymentTokenCard`)

1 produto → token direto → checkout. **UI comentada** no shopping atual, mas código ativo.

### Fluxo C — Via `/cart`

Revisão explícita do carrinho antes de pagar. Mesma lógica de modais.

## Modais de pagamento (sequência típica)

```
addCard → authenticateCard → confirmPayment (DefinePaymentModal) → /checkout
```

| Modal | Componente | Trigger |
|-------|------------|---------|
| Adicionar cartão | `AddCardWalletModal` | `!hasCreditCard` |
| Autenticar cartão | `AuthenticateCardModal` | `card.authenticated === false` |
| Confirmar pagamento | `DefinePaymentModal` | Cartão pronto |

## Cálculo de preços

| Parcelas | Juros (`getInterestTax`) |
|----------|--------------------------|
| 1x | 0% |
| 2x | 2,5% |
| 3x | 5% |

Taxa de serviço: `getOurServiceTax` retorna 0; UI do cart exibe R$1,00 hardcoded.

## WebSocket no checkout

| Evento | Direção |
|--------|---------|
| `check_payment_token` | Client → Server |
| `update_payment_token` | Server → Client (`processing`, `paid`) |

**Bug:** URL hardcoded `https://hml.api.tapapp.com.br/` em `checkout/page.tsx`.

## API

| Método | Endpoint |
|--------|----------|
| GET | `/party/{partyId}` |
| POST | `/payment-token/create` |
| GET | `/customer/default-credit-card` |
| GET | `/payment/special-token` |
| POST | IOPay tokenize |
| POST | `/customer/add-credit-card` |
| POST | `/payment/authenticate-card` |

Detalhes: [api-consumida-p0.md](../api-consumida-p0.md), [api/payment-token.md](../api/payment-token.md).

## Estado

Redux: `party`, `shoppingCart`, `payment`
Contexts: `payment`, `shoppingCart`, `global`, `information`

Ver [frontend/estado.md](../frontend/estado.md).

## Relação com gestão operacional

Fichas geradas pelo cliente são processadas por workers (montador → atendente). Ver [gestao-operacional.md](./gestao-operacional.md).
