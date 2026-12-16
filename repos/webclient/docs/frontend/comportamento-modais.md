# Comportamento de Modais

Mapa completo de **quando cada modal abre**, **o que dispara**, **transições entre modais** e **fechamento**.

## Padrão visual comum

Quase todos os modais usam `BaseBottomModal` → componente `Drawer` (vaul/shadcn) que **desliza de baixo para cima**, com:
- Header: `ModalHeader` (título + botão fechar)
- Footer: botão de ação principal (`BaseButton`, geralmente rosa ou preto)
- Overlay escuro ao fundo

Exceções: modais de informação (`InformationQRCode`, `InformationInstallments`) e `AddBalanceModal`.

---

## 1. AuthProvider (`contexts/auth.tsx`)

Controlado por `modalContent`: `"signin"` | `"pendent-data"` | `"ready"`

| Modal | Abre quando | Fecha quando |
|-------|-------------|--------------|
| `RegisterModal` | `open && modalContent === "signin"` | `handleClose` |
| `PendentDataModal` | `open && modalContent === "pendent-data"` | Submit com sucesso ou fechar |

### Triggers de abertura

| Ação do usuário | Condição | Modal |
|-----------------|----------|-------|
| Clica "Gerar Ficha" (shopping/cart) | `status !== "ready"` | `RegisterModal` via `handleOpenSignUpModal()` |
| Clica "Entrar na festa" (invite) | `status !== "ready"` | `RegisterModal` |
| Clica finalizar (store) | `status !== "ready"` | `RegisterModal` |
| Após login Google | `session.user.status === "pendent"` | `PendentDataModal` (automático via `useEffect`) |

### Transições

```mermaid
stateDiagram-v2
    [*] --> signin: handleOpenSignUpModal
    signin --> pendent_data: OAuth OK + status=pendent
    signin --> ready: OAuth OK + status=ready
    pendent_data --> ready: POST pendent-data + session.update
    ready --> [*]: modais fecham
```

**Pós-cadastro (`PendentDataModal` sucesso):**
1. `session.update()`
2. Fecha modal
3. `setOpenPaymentModal(true)` — abre fluxo de pagamento

**`RegisterModal` callbackUrl:** preserva URL + carrinho (`spct`) para redirect pós-OAuth.

---

## 2. PaymentProvider (`contexts/payment.tsx`)

Controlado por `openPaymentModal` (GlobalProvider) + `modalContent`.

### Tabela de modais

| `modalContent` | Componente | Fluxo |
|----------------|------------|-------|
| `addCard` | `AddCardWalletModal` | Fichas (shopping), invite |
| `confirmPayment` | `DefinePaymentModal` | Fichas (shopping) |
| `authenticateCard` | `AuthenticateCardModal` | Fichas, invite |
| `choosePaymentMethod` | `ChoosePaymentMethodModal` | Invite/ingresso |
| `buyInvite` | `BuyInviteModal` | Compra de ingresso |
| `confirm-payment-method` | `ConfirmPaymentMethodModal` | Store checkout |
| `add-card-wallet` | `AddCardWalletModal` | Wallet |
| `authenticate-card-wallet` | `AuthenticateCardWalletModal` | Wallet, store |
| `choose-payment-method-store` | `ChoosePaymentMethodStoreModal` | Store (1ª compra) |
| `insufficient-balance` | `InsufficientBalanceModal` | Store (saldo insuficiente) |

### `modalContent` inicial por tela (no mount)

| Tela | `setModalContent` no mount |
|------|---------------------------|
| `/shopping/[partyId]` | `"confirmPayment"` |
| `/invite/[partyId]` | `"choosePaymentMethod"` |
| `/event/[partyId]` | `"choosePaymentMethod"` |
| `/store/products/[shopId]` | `"confirm-payment-method"` |

---

## 3. Fluxo P0 — Fichas (shopping)

### Trigger principal

Botão footer **"Gerar Ficha"** → `handleOpenPaymentModal()`

**Pré-condições:**
| Condição | Resultado |
|----------|-----------|
| Carrinho vazio | Toast info (não abre modal) |
| Não logado / `status !== ready` | `RegisterModal` |
| Logado + itens | Abre `PaymentProvider` |

### Sequência de modais

```mermaid
flowchart TD
    A[handleOpenPaymentModal] --> B{payment.card no Redux?}
    B -->|Não| C[addCard - AddCardWalletModal]
    B -->|Sim| D[confirmPayment - DefinePaymentModal]
    C --> E[authenticate-card-wallet*]
    D --> F{card.authenticated?}
    F -->|Não| G[authenticateCard]
    F -->|Sim| H[Usuário confirma parcelas]
    G --> I[confirm-payment-method**]
    H --> J[POST payment-token/create]
    J --> K[/checkout]
```

\* `AddCardWalletModal` após sucesso sempre chama `setModalContent("authenticate-card-wallet")` — no fluxo shopping isso pode desviar para o modal da wallet em vez de `authenticateCard` (comportamento atual do código).

\*\* `AuthenticateCardModal` após sucesso, fora de invite/wallet, chama `setModalContent("confirm-payment-method")` (modal da store) em vez de `confirmPayment` — possível inconsistência no fluxo shopping.

### DefinePaymentModal — lógica interna

| Momento | Comportamento |
|---------|---------------|
| Abre sem cartão no Redux | `setModalContent("addCard")`, retorna `null` |
| Abre com cartão não autenticado | `setModalContent("authenticateCard")` |
| Abre com cartão autenticado | Exibe parcelas (1–3) + cartão |
| Clica parcela | Expande lista de opções; 2º clique confirma |
| "Gerar Ficha" | `POST /payment-token/create` → `/checkout` |
| Erro na API | Toast error |

### Fechar modal de pagamento (invite)

`handleClose` no PaymentProvider: se `isUserInInviteSection`, redefine `modalContent` para `"choosePaymentMethod"`.

---

## 4. Fluxo P1 — Convites (`/invite/[partyId]`)

### Botão "Entrar na festa" (`handleJoin`)

| Condição | Ação |
|----------|------|
| `status !== ready` | `RegisterModal` |
| `wasInvitedToPartiesIds` não inclui partyId | Toast erro |
| Convidado válido | `handleOpenPaymentModal()` → `ChoosePaymentMethodModal` |

### ChoosePaymentMethodModal

| Botão | Condição | Próximo modal |
|-------|----------|---------------|
| Cartão | Sem convite (exceto party 5) | Toast erro + fecha |
| Cartão | Cartão autenticado | `buyInvite` |
| Cartão | Cartão não autenticado | `authenticate-card-wallet` |
| Cartão | Sem cartão salvo | `addCard` |
| PIX | — | Cria PIX → `qrcode-buy-ingress.modal` (sub-modal) |

### BuyInviteModal

- Carrega `GET /party/info/{partyId}`
- Submit: `POST /payment/buy-ingress/{partyId}` ou `buy-event-ingress` (partyId 3)

---

## 5. Fluxo P2 — Store (`/store/products/[shopId]`)

### Botão finalizar

| Condição | Ação |
|----------|------|
| Carrinho vazio | Toast |
| Não logado | `RegisterModal` |
| Sem método de pagamento default | `choose-payment-method-store` |
| Default = cartão | `confirm-payment-method` |
| Default = saldo | `handleBalancePayment()` direto (sem modal) |

### choose-payment-method-store

Usuário escolhe cartão ou saldo → `setDefaultPaymentMethod` → `confirm-payment-method` ou pagamento direto.

### confirm-payment-method

Similar ao `DefinePaymentModal` mas chama `POST /customer/create-order` → `/store/checkout`.

### insufficient-balance

Quando saldo < total do pedido.

### UI extra na store

- `CartPopup` — popup flutuante do carrinho (toggle `isCartOpen`)
- `ButtonCart` — FAB rosa fixo bottom-right
- `ButtonCleanCart` — FAB azul para limpar

---

## 6. Fluxo P1 — Wallet (`/store/wallet`)

| Ação | Modal |
|------|-------|
| "Adicionar cartão" | `add-card-wallet` |
| "Adicionar saldo" | `AddBalanceModal` (estado local, não PaymentProvider) |
| AddBalance sucesso | `qrcode-balance.modal` (PIX) |

### AddCardWalletModal (wallet)

Após sucesso: `authenticate-card-wallet` → após auth: toast + fecha.

---

## 7. InviteProvider (`contexts/invite.tsx`)

| Modal | Abre quando |
|-------|-------------|
| `InviteModal` | `handleOpen()` + `modalContent === "invite"` |
| `SendMessageModal` | Após criar convite → `setModalContent("send-message")` |

**Trigger:** botão "Convidar" na página invite ou management.

---

## 8. InformationProvider (`contexts/information.tsx`)

Modais educativos — abrem **apenas uma vez** (salvo em `localStorage`).

| Modal | Chave localStorage | Quando abre |
|-------|-------------------|-------------|
| `InformationQRCode` | `information-qrcode` | Checkout fichas/store, após 300ms se `shouldOpen` |
| `InformationInstallments` | `information-installments` | Comentado no invite |

`handleClose` salva `"viewed"` no localStorage → não abre de novo.

---

## 9. CashierProvider (`contexts/cashier.tsx`) — P3

| Modal | Trigger |
|-------|---------|
| `CashierBraceletNumberModal` | Footer "Informar pulseira" → `handleOpenModal("bracelet-modal")` |
| `CashierChooseMethodModal` | Após informar pulseira → `method-modal` |

Sequência: produtos → pulseira → método → `POST /payment-token/cashier-create`.

---

## 10. Management — modais pontuais (P3)

| Modal | Abre quando |
|-------|-------------|
| `AuthorizeEntriesModal` | Botão no dashboard gerente |
| `ManageBatchesModal` | Botão "Lotes" |
| `ManageProductsModal` | Botão "Produtos" |
| `IngressViaPixModal` | Venda ingresso PIX pelo gerente |
| `IngressPendentDataModal` | Dados pendentes de convidado |
| `AddWorkerModal` | Adicionar worker |

Estes usam estado local (`useState`) nos componentes pai, não os contexts globais.

---

## 11. Toasts (feedback sem modal)

| Situação | Tipo | Mensagem |
|----------|------|----------|
| Carrinho vazio | info | "Você precisa adicionar algum produto..." |
| Sem convite | error | "você não tem convites para essa festa" |
| Pagamento processando | loading | "Processando pagamento..." |
| Pagamento pago | success | "Pagamento autorizado!" |
| Erro gerar ficha | error | "Erro ao gerar ficha..." |
| Juros alterados | info | "Taxa de juros alterada." |

**Checkout:** toasts via `react-toastify`.
**Add card / wallet:** `AnimatedToast` via `useAnimatedToast` no PaymentProvider.

---

## 12. Resumo por provider

| Provider | Modais | Estado de abertura |
|----------|--------|-------------------|
| `AuthProvider` | 2 | `open` + `modalContent` |
| `PaymentProvider` | 10 | `openPaymentModal` + `modalContent` |
| `InviteProvider` | 2 | `open` + `modalContent` |
| `InformationProvider` | 2 | `showInformationDialog` + localStorage |
| `CashierProvider` | 2 | `modalOpen` |
| Local (wallet, management) | vários | `useState` por página |

## Referências

- Comportamento de modais: [comportamento-modais.md](./comportamento-modais.md)
- UI e estilos: [ui-estilos.md](./ui-estilos.md)
- Código: `src/contexts/auth.tsx`, `payment.tsx`, `invite.tsx`, `information.tsx`, `cashier.tsx`
