# P0 — Fichas (Geração e Compra)

Fluxo completo de compra de fichas: catálogo da festa → carrinho → definição de pagamento → geração do payment token → checkout com QR code e acompanhamento via WebSocket.

## Visão geral

```mermaid
flowchart TD
    A["GET /party/{partyId}"] --> B[Shopping UI]
    B --> C{Usuário logado?}
    C -->|Não| D[RegisterModal]
    C -->|Sim| E[Carrinho com produtos]
    E --> F{Tem cartão?}
    F -->|Não| G[AddCardModal]
    F -->|Sim, não autenticado| H[AuthenticateCardModal]
    F -->|Sim, autenticado| I[DefinePaymentModal]
    G --> H
    H --> I
    I --> J["POST /payment-token/create"]
    J --> K["/checkout - QR Code"]
    K --> L[Socket: update_payment_token]
    L --> M{status = paid?}
    M -->|Sim| N[Pagamento confirmado]
```

## Rotas

| URL | Arquivo | Status | Papel |
|-----|---------|--------|-------|
| `/shopping/[partyId]` | `src/app/(party)/(old)/shopping/[partyId]/page.tsx` | `legado` | Catálogo e seleção de produtos |
| `/cart` | `src/app/(party)/(old)/cart/page.tsx` | `legado` | Revisão do carrinho (acesso secundário) |
| `/checkout` | `src/app/(party)/(old)/checkout/page.tsx` | `legado` | QR code + status de pagamento |

## Fluxo principal: Shopping → Pagamento → Checkout

### 1. Carregar catálogo da festa

Ao entrar em `/shopping/[partyId]`:

1. `setActualPartyId(partyId)` no Redux
2. `GET /party/{partyId}` — sem auth
3. Response: `response.data.content.party.stock` → `setProducts()` no Redux
4. Produtos agrupados por `productType` via `GlobalProvider` (`groupedPartyProducts`)

**Query params suportados:**

| Param | Efeito |
|-------|--------|
| `clear=true` | Limpa carrinho e remove param da URL |
| `redirect-from-signin=true` | Fluxo pós-login (ver [p0-autenticacao.md](./p0-autenticacao.md)) |
| `spct=[{pId,qtt}]` | Restaura carrinho após login |

### 2. Adicionar produtos ao carrinho

**Via `ProductCard`** (fluxo padrão):
- `addProductToCart` / `removeProductFromCart` no Redux
- Quantidade exibida via `useShoppingCartStore().getQuantityOfProductInShoppingCart`

**Via `PaymentTokenCard`** (compra rápida — `comentado` no shopping atual):
- Substitui carrinho por 1 produto (`setCartToSingleProduct`)
- Chama `POST /payment-token/create` diretamente
- Redireciona para `/checkout` sem passar pelo modal de pagamento
- **Status:** código presente mas seção comentada na UI do shopping

### 3. Footer "Gerar Ficha"

Botão no footer da página de shopping (`BaseFooter`):

| Condição | Ação |
|----------|------|
| Carrinho vazio | Toast: "Você precisa adicionar algum produto para gerar a ficha" |
| Não logado ou `status !== "ready"` | Abre `RegisterModal` |
| Logado e com itens | Abre fluxo de pagamento (`handleOpenPaymentModal`) |

### 4. Orquestração de modais de pagamento

> Documentação completa de triggers, transições e todos os providers: [frontend/comportamento-modais.md](./frontend/comportamento-modais.md)

O `PaymentProvider` (`src/contexts/payment.tsx`) gerencia uma pilha de modais. No fluxo de fichas (shopping), a sequência típica é:

```mermaid
stateDiagram-v2
    [*] --> addCard: sem cartão
    addCard --> authenticateCard: cartão adicionado
    authenticateCard --> confirmPayment: cartão verificado
    confirmPayment --> checkout: token criado
    addCard --> confirmPayment: já tem cartão autenticado
```

| `modalContent` | Componente | Quando |
|----------------|------------|--------|
| `addCard` | `AddCardWalletModal` | `!hasCreditCard` ou sem cartão no Redux |
| `authenticateCard` | `AuthenticateCardModal` | Cartão existe mas `authenticated === false` |
| `confirmPayment` | `DefinePaymentModal` | Cartão autenticado, confirma parcelas e gera ficha |

**Nota:** O `PaymentProvider` também define `confirm-payment-method` para o fluxo da loja (`/store`). No shopping, o modal ativo é `confirmPayment` → `DefinePaymentModal`.

### 5. Adicionar cartão (`addCard`)

Hook `useAddCard` (`src/app/api/hooks/add-card.hook.ts`):

1. `GET /payment/special-token` — obtém token IOPay
2. `POST https://api.iopay.com.br/api/v1/card/tokenize/token` — tokeniza cartão (sandbox em não-prod)
3. `POST /customer/add-credit-card` — salva cartão no backend Tap
4. `dispatch(setCard(creditCard))` — atualiza Redux

### 6. Autenticar cartão (`authenticateCard`)

Micro-cobrança para verificar titularidade:

```ts
POST /payment/authenticate-card
Body: { centsAmount, creditCardId }
```

Usuário informa o valor exato cobrado (ex.: R$ 1,23). Após sucesso:
- `creditCard.authenticated = true` no Redux
- Redireciona para `confirmPayment` (fluxo shopping)

### 7. Definir pagamento e gerar ficha (`DefinePaymentModal`)

1. Carrega cartão padrão: `GET /customer/default-credit-card`
2. Usuário escolhe parcelas (1, 2 ou 3)
3. Clica "Gerar Ficha"
4. `POST /payment-token/create`:

```ts
Body: {
  products: [{ code, quantity, amount, name }],
  partyId: actualPartyId,
  installments: number
}
Headers: { Authorization: Bearer <token> }
```

5. Response: `{ qrCode, paymentTokenId }`
6. Redux: `setQrCode`, `setPaymentTokenId`
7. Navega para `/checkout`

**Mensagem na UI:** "Nenhuma compra é realizada ao gerar ficha" — a cobrança ocorre quando o QR é escaneado/processado.

### 8. Checkout — QR Code e WebSocket

Tela `/checkout` (`PaymentToken` component):

**Exibição:**
- QR code renderizado via `dangerouslySetInnerHTML` (SVG/HTML retornado pela API)
- `PaymentInfoCard` — resumo: total, parcelas, últimos 4 dígitos do cartão
- Lista de produtos do carrinho
- Indicador de conexão WebSocket (bolinha azul = conectado)

**WebSocket (Socket.IO):**

```ts
io(baseURL, { auth: { token: session.user.token } })
```

| Evento | Direção | Ação no frontend |
|--------|---------|------------------|
| `check_payment_token` | Client → Server | Emitido no `connect` com `paymentTokenId` |
| `update_payment_token` | Server → Client | Atualiza status: `processing` → toast loading; `paid` → toast sucesso |

**Status possíveis:** `awaiting_payment`, `processing`, `error_payment`, `paid`

**Persistência:** `actualPartyId` salvo em `localStorage` como `partyId` para recuperação.

**Voltar:** redireciona para `/shopping/{partyId}?clear=true` (limpa carrinho).

### 9. Fluxo alternativo: Carrinho (`/cart`)

Rota secundária com mesma lógica de "gerar ficha":
- Exibe itens do carrinho
- Footer com totais (taxa de serviço hardcoded R$ 1,00)
- Botão abre modal de pagamento se autenticado, senão modal de login

## Cálculo de preços

Utilitários em `src/utils/installments/`:

| Função | Comportamento |
|--------|---------------|
| `getInterestTax(installments)` | 1x: 0%, 2x: 2,5%, 3x: 5% |
| `getOurServiceTax(installments)` | Sempre 0 (taxa fixa tratada separadamente na UI do cart) |
| `getTotalByInstallments(total, installments)` | `total + juros` |

**Context `shoppingCart`:**
- `totalProductPriceFormatted` — soma dos produtos
- `totalPriceFormattedWithTax` — total com juros
- `getInstallmentsPrices(n)` — valor por parcela
- `getOurServiceFinalFormatted` — diferença entre total com taxa e produtos (juros efetivos)

**Na UI do shopping footer:** exibe "Nosso serviço" via `getOurServiceFinalFormatted`.
**Na UI do cart:** "Nosso serviço" hardcoded como `R$1,00`.

## Estados de pagamento

Definidos em `src/types/index.d.ts`:

```ts
type IPaymentStatus = "waiting_payment" | "error_payment" | "paid";
type IServiceStatus = "generated" | "awaiting_service" | "in_service" | "service_done";
```

No checkout, o socket retorna strings `processing` e `paid` (tipo local `PaymentStatus` na page).

## Componentes-chave

| Componente | Arquivo | Função |
|------------|---------|--------|
| `ProductCard` | `src/components/Shopping/ProductCard.tsx` | Card de produto com +/- quantidade |
| `ProductsSection` | `src/components/Shopping/ProductsSection.tsx` | Seção por categoria |
| `PriceInfoFooter` | `src/components/Shopping/PriceInfoFooter.tsx` | Resumo de preços no footer |
| `PaymentTokenCard` | `src/components/Shopping/PaymentTokenCard.tsx` | Compra rápida 1-click |
| `DefinePaymentModal` | `src/components/modal/MethodPayment/DefinePaymentModal.tsx` | Parcelas + gerar ficha |
| `AddCardWalletModal` | `src/components/modal/Balance/add-card-wallet-new.modal.tsx` | Formulário de cartão |
| `AuthenticateCardModal` | `src/components/modal/MethodPayment/AuthenticateCardModal.tsx` | Verificação micro-cobrança |
| `PaymentInfoCard` | `src/components/Checkout/PaymentInfoCard.tsx` | Resumo no checkout |
| `ProductCard` (checkout) | `src/components/Checkout/ProductCard.tsx` | Produto na tela de checkout |

## Redux envolvido

| Slice | Campos relevantes |
|-------|-------------------|
| `party` | `actualPartyId`, `products` |
| `shoppingCart` | `ShoppingCartItemProps[]` (product + quantity) |
| `payment` | `card`, `installments`, `qrCode`, `paymentTokenId`, `loadingQrCode` |

## Critérios de aceite

- [ ] Usuário vê catálogo de produtos da festa carregado por `partyId`
- [ ] Usuário adiciona/remove produtos no carrinho
- [ ] Footer exibe totais corretos (produtos + juros por parcela)
- [ ] Usuário não logado é direcionado ao login ao tentar gerar ficha
- [ ] Usuário sem cartão passa pelo fluxo de adicionar cartão (IOPay)
- [ ] Usuário com cartão não autenticado passa pela verificação de micro-cobrança
- [ ] "Gerar Ficha" cria payment token e exibe QR code no checkout
- [ ] Status de pagamento atualiza em tempo real via WebSocket
- [ ] Pagamento confirmado exibe feedback visual (toast "Pagamento autorizado!")
- [ ] Botão voltar no checkout limpa carrinho e retorna ao shopping

## Dívida técnica conhecida (não replicar)

| Problema | Local | Recomendação no novo repo |
|----------|-------|---------------------------|
| Socket URL hardcoded | `checkout/page.tsx` usa `https://hml.api.tapapp.com.br/` | Usar mesma base URL da API via env |
| `PaymentTokenCard` comentado | `shopping/page.tsx` | Decidir se compra rápida entra no P0 |
| Taxa de serviço inconsistente | Cart hardcoded R$1 vs shopping calculado | Unificar lógica |
| `dangerouslySetInnerHTML` para QR | `checkout/page.tsx` | Usar lib de QR (ex.: `qrcode.react`) |
| Recomendações desativadas | `GET /party/recommended-tokens` comentado | Fora do P0 |
| Transição modal shopping pós-add-card | `AddCardWalletModal` → `authenticate-card-wallet` em vez de `authenticateCard` | Corrigir fluxo no novo repo |
| Transição pós-auth cartão no shopping | `AuthenticateCardModal` → `confirm-payment-method` (store) | Deveria ir para `confirmPayment` |

## UI e estilo

Ver [frontend/ui-estilos.md](./frontend/ui-estilos.md) — fundo `bg-gray-200`, cards brancos, footer fixo, drawer bottom sheet.

## Endpoints e eventos consumidos

Ver [api-consumida-p0.md](./api-consumida-p0.md).
