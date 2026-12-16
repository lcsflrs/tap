# Módulo: Convites e Ingressos

**Prioridade:** P1

## Resumo

Usuários convidados acessam a festa via link de convite, compram ingresso (cartão ou PIX) e promotores gerenciam convites e métricas de conversão.

## Rotas

| URL | Arquivo | Status | Função |
|-----|---------|--------|--------|
| `/invite/[partyId]` | `(party)/invite/[partyId]/page.tsx` | `ativo` | Página principal do convite |
| `/event/[partyId]` | `(party)/event/[partyId]/page.tsx` | `ativo` | Variante da página de evento |
| `/invite/[partyId]/management` | `(party)/invite/[partyId]/management/page.tsx` | `ativo` | Dashboard do promotor |

## Fluxo do convidado (`/invite/[partyId]`)

```mermaid
flowchart TD
    A[Acessa link de convite] --> B{Logado e ready?}
    B -->|Não| C[RegisterModal]
    B -->|Sim| D{wasInvitedToPartiesIds inclui partyId?}
    D -->|Não| E[Toast: sem convite]
    D -->|Sim| F[ChoosePaymentMethodModal]
    F --> G{Método}
    G -->|Cartão| H[BuyInviteModal]
    G -->|PIX| I[QRCode ingresso PIX]
    H --> J[Ingresso comprado]
    I --> J
```

### Validações

- Usuário deve estar `status === "ready"`
- `session.user.wasInvitedToPartiesIds` deve incluir `party.actualPartyId`
- Exceção hardcoded: `partyId !== 5` para validação de convite no `ChoosePaymentMethodModal`

### Modais envolvidos

| Modal | Componente | Função |
|-------|------------|--------|
| Escolher método | `ChoosePaymentMethodModal` | Cartão vs PIX |
| Comprar ingresso | `BuyInviteModal` | Pagamento com cartão |
| QR PIX ingresso | `qrcode-buy-ingress.modal` | Pagamento PIX |
| Enviar convite | `InviteModal` | Promotor cria convite |

## Fluxo do promotor (`/invite/[partyId]/management`)

1. Verifica se `partyPromoterIds` inclui `partyId`
2. `GET /promoter/get-invites-data/{partyId}`
3. Exibe métricas: convites enviados, compradores, bônus, % conversão
4. Lista de convidados com status (`InvitedUserStatus`)
5. Botão para enviar novo convite (`InviteModal`)

### Métricas exibidas

| Métrica | Campo API |
|---------|-----------|
| Convites enviados | `amountOfInvites` |
| Compradores | `amountOfBuyers` |
| Bônus | `bonusInCents` |
| % conversão | `percentageOfBuyers` |

## Compra de ingresso — cartão

**`BuyInviteModal`:**

1. `GET /party/info/{partyId}` — dados da festa e preço
2. `POST /payment/buy-ingress/{partyId}` ou `POST /payment/buy-event-ingress/{partyId}` (quando `partyId === 3`)

## Compra de ingresso — PIX

**`ChoosePaymentMethodModal` → PIX:**

1. `POST /payment/ingress-pix-transactions` via `apiGateway.createIngressPixTransaction`
2. Exibe QR em `qrcode-buy-ingress.modal`
3. Polling: `POST /payment/get-pix-status`

## Enviar convite

**`InviteModal`:**

```ts
POST /promoter/create-invite/{partyId}
Body: { phone, name? }
```

## Context

- `invite.tsx` — modais de convite e envio de mensagem
- `inviteSlice` — `partyId`, estado do convite

## API

| Método | Endpoint | Doc |
|--------|----------|-----|
| GET | `/party/info/{partyId}` | [api/party.md](../api/party.md) |
| POST | `/payment/buy-ingress/{partyId}` | [api/payment.md](../api/payment.md) |
| POST | `/payment/buy-event-ingress/{partyId}` | [api/payment.md](../api/payment.md) |
| POST | `/payment/ingress-pix-transactions` | [api/payment.md](../api/payment.md) |
| POST | `/payment/get-pix-status` | [api/payment.md](../api/payment.md) |
| POST | `/promoter/create-invite/{partyId}` | [api/promoter.md](../api/promoter.md) |
| GET | `/promoter/get-invites-data/{partyId}` | [api/promoter.md](../api/promoter.md) |

## Critérios de aceite

- [ ] Convidado com convite válido compra ingresso via cartão
- [ ] Convidado compra ingresso via PIX com confirmação
- [ ] Usuário sem convite recebe feedback claro
- [ ] Promotor vê métricas e lista de convidados
- [ ] Promotor envia convite por telefone

## Notas para novo repo

- Remover hardcode `partyId === 3` e `partyId !== 5`
- Unificar `/invite` e `/event` se forem equivalentes
- Confetti (`useConfetti`) na página de convite — avaliar manter
