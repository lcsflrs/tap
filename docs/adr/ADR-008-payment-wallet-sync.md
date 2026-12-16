# ADR-008 — `payment` expõe wallet síncrono (além da saga)

**Status:** Aceito

## Contexto

O `payment` é participante da saga: o agregado `Payment` é 1:1 com `orderId` e
reage a `order.payment-requested`. O webclient precisa cadastrar cartão
tokenizado e persistir preferência (`card` | `balance`) **fora** de qualquer
pedido.

O event store atual (`PaymentDomainEvent`) tem FK para `Payment`, e o kernel
só aceita um `DOMAIN_EVENT_DELEGATE`. Colocar wallet no outbox exigiria mudar
o kernel sem consumidor de `card.added` no v1.

## Decisão

O `payment` é **híbrido**:

- **Saga (inalterada):** `Payment` + outbox + RabbitMQ.
- **Wallet síncrono:** agregado `Wallet` (identidade = `customerId` do auth),
  persistido no schema `payment`, **sem** event store/outbox no v1.
- Expõe **gRPC** `tap.payment.v1` (`PAYMENT_GRPC_URL`, `:50054`).
- O `api-gateway` é a única porta do webclient (GraphQL → gRPC), como no
  [ADR-007](./ADR-007-auth-identity-sync.md). Continua BFF ([ADR-006](./ADR-006-api-gateway-bff-puro.md)).
- PAN/CVV nunca entram no backend: o client tokeniza na IOPay; o RPC recebe
  token + metadados.
- O gateway extrai `customerId` do JWT (`iss=tap-auth`) e envia no gRPC. O
  `payment` confia no BFF.
- Cadastro de cartão reutilizável (API IOPay 2.0):
  1. `GetCardTokenizationSession` → `POST v1/card/authentication` (special-token)
  2. Browser → `POST v1/card/tokenize/token` (PAN só no client)
  3. `AddCreditCard` → `POST auth/login` (JWT do seller) → `POST v1/customer/new`
     (comprador IOPay, 1x por wallet) → `POST v1/card/associate_token_with_customer`
     (special-token). O wallet guarda `providerCustomerId` e o `id_card`.

RPCs: `AddCreditCard`, `ListCreditCards`, `GetDefaultCreditCard`,
`SetDefaultPaymentMethod`, `GetWalletInfo`, `AuthenticateCard` (stub),
`GetCardTokenizationSession` (IOPay special-token; PAN continua no browser).

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|-------------|------------------------|
| Wallet no `auth` | Identidade ≠ instrumento de pagamento |
| Wallet no `api-gateway` | Viola ADR-006 |
| Serviço `wallet` separado | Mesmo bounded context com hop extra |
| Outbox/`WalletDomainEvent` no v1 | Sem consumidor; event store atual é FK de `Payment` |

## Consequências

- **Positivas:** cartão e preferência ficam no contexto que já recebe
  `customerId` na saga; cobrança real no futuro lê o mesmo wallet.
- **Negativas:** `payment` tem dois estilos (EDA + sync). Agentes devem ler
  este ADR antes de publicar `card.added` no broker.
- **Gatilho de revisão:** quando outro serviço precisar reagir a cartão
  cadastrado, generalizar o event store (sem FK rígida) ou tabela própria —
  sem mover domínio para o gateway.
