# UI e Estilos por Tela

Mapa visual do tap-web: **cores de fundo**, **tema**, **componentes de layout** e **padrões de estilo** por rota.

## Design system

### Tokens de cor (`src/app/globals.css`)

| Token | Valor | Uso típico |
|-------|-------|------------|
| `brand-pink-1` | `#b85cfa` | Botões primários, FABs, destaques |
| `brand-pink-2`–`4` | magenta/roxo | Gradientes, acentos |
| `brand-blue-1`–`4` | cyan/azul | Links, indicadores online, PIX |
| `dark-gray-1` | `#181818` | Fundo escuro (invite, landing) |
| `success` | `#2c6f0d` | Valores pagos, badges |
| `error` | `#761414` | Erros |
| `golden` | `#daa520` | Acentos |
| `light-text-1`–`3` | branco com opacidade | Texto em fundo escuro |
| `dark-text-1`–`3` | preto com opacidade | Texto em fundo claro |

### Animações customizadas

| Nome | Uso |
|------|-----|
| `animate-wiggle` | Micro-interações |
| `animate-bounce-in` | Entrada de elementos |
| `fade-in delay-N` | ProductCards no shopping (stagger) |
| `blink-shake` | Logo da festa no invite |
| `animate-ping` | Indicador socket conectado |

### Componentes base de estilo

| Componente | Estilo |
|------------|--------|
| `BaseButton` | Fundo preto, texto branco uppercase, `rounded-md`. Override comum: `bg-brand-pink-1` |
| `BaseFooter` | Fixo bottom, fundo branco, sombra `rgba(0,0,0,0.25)`, max-width `max-w-lg` |
| `BaseBottomModal` | Drawer bottom sheet (vaul), header/footer com borda |
| `BasePage` | Container de página |
| `BaseCard` | Card branco com sombra |

### Logos

`getTapLogo(type)` — variantes: `"blue-bg"`, `"dark-bg"`, `"light-bg"` conforme fundo da tela.

---

## Estilo por tela

### `/` — Landing (P3)

| Aspecto | Valor |
|---------|-------|
| Fundo `#html-div` | `bg-dark-gray-1` |
| Fundo página | `bg-white` (seções internas) |
| Header | Fixo, `bg-white/95 backdrop-blur`, borda inferior |
| Hero/Research/Contact | Seções alternadas branco |
| CTA contact | `bg-purple-600` (não usa token brand) |
| Tipografia | Sans-serif padrão Tailwind |

---

### `/policy` (P3)

| Aspecto | Valor |
|---------|-------|
| Fundo | `bg-gray-200` |
| Layout | Texto corrido, padding `p-4` |

---

### `/invite/[partyId]` e `/event/[partyId]` (P1)

| Aspecto | Valor |
|---------|-------|
| Fundo `#html-div` | `bg-dark-gray-1` |
| Fundo `BasePage` | `bg-dark-gray-1` |
| Logo Tap | `getTapLogo("dark-bg")` |
| Texto principal | `text-light-text-1`, `text-light-text-2` |
| Destaque data | `text-brand-blue-1` |
| Logo festa | Imagens `/party-logos/` com opacidade 0.04 de fundo |
| Efeito | Canvas confetti (`useConfetti`) |
| Botões | `BaseButton` com `bg-brand-pink-1`, texto uppercase |
| Esgotado | `text-red-500 text-3xl` |

**Sensação visual:** festa/noturno, fundo escuro, roxo e cyan.

---

### `/invite/[partyId]/management` (P1)

| Aspecto | Valor |
|---------|-------|
| Fundo | `bg-gray-50` |
| Cards métricas | `ShowDataCard` — ícones coloridos |
| Barra progresso | `bg-gray-200` track, `bg-brand-pink-1` fill |
| Toggle | Switch rosa quando ativo |
| Header | `BaseHeader` com back |

**Sensação visual:** dashboard claro, administrativo.

---

### `/shopping/[partyId]` (P0)

| Aspecto | Valor |
|---------|-------|
| Fundo `#html-div` | `bg-gray-200` |
| Fundo `BasePage` | `bg-gray-200` |
| Loading | `BaseLoadingAnimation` preto, centralizado |
| ProductCards | Fundo branco, `shadow-md`, `rounded-2xl` |
| ProductsSection | Scroll horizontal por categoria |
| Footer | Branco fixo, collapsible com preços |
| Botão CTA | "Gerar Ficha" — `BaseButton` preto default |

**Sensação visual:** app de pedidos claro, cards brancos sobre cinza.

---

### `/cart` (P0)

| Aspecto | Valor |
|---------|-------|
| Fundo | Padrão (branco via BasePage) |
| Header | `BackHeader` |
| Carrinho vazio | Texto `text-gray-700`, botão branco com sombra |
| Footer | Total + taxa serviço R$1 hardcoded + total verde (`text-success`) |
| CTA | "gerar ficha" lowercase |

---

### `/checkout` — fichas (P0)

| Aspecto | Valor |
|---------|-------|
| Fundo | `bg-gray-200` |
| QR code | Container branco `w-60 h-60 rounded-lg` |
| QR pago | `shadow-success-sm` (borda verde) |
| Socket online | Bolinha `bg-brand-blue-4` com `animate-ping` |
| Socket offline | Ícone wifi cortado |
| PaymentInfoCard | `BaseCard` expansível, total em `text-success` |
| Divisores | `bg-gray-300` h-px |

---

### `/store/products/[shopId]` (P2)

| Aspecto | Valor |
|---------|-------|
| Fundo | `bg-gray-200` (igual shopping) |
| Header | `GoToPartyHeader` + botão wallet (`MdWallet`) |
| Carrinho | `CartPopup` + FABs flutuantes |
| FAB carrinho | `bg-brand-pink-1`, bottom-right, `rounded-full` |
| FAB limpar | `bg-brand-blue-3`, ao lado do carrinho |
| Produtos | Mesmo padrão ProductCard do shopping |

---

### `/store/checkout` (P2)

| Aspecto | Valor |
|---------|-------|
| Fundo | `bg-gray-200` |
| Layout | Similar ao checkout fichas |
| QR | Componente `qr-code` (não innerHTML) |
| PaymentInfoCard | `payment-info-balance` quando pago com saldo |

---

### `/store/wallet` (P1)

| Aspecto | Valor |
|---------|-------|
| Fundo | `bg-gray-200 h-screen` |
| Logo | `getTapLogo("blue-bg")` se default=balance, senão `"light-bg"` |
| Card saldo | `bg-white rounded-lg` centralizado |
| Skeleton loading | `bg-gray-200` placeholder |
| Seções | Cartões e histórico em cards brancos |

---

### `/admin` — Login worker (P3)

| Aspecto | Valor |
|---------|-------|
| Fundo | Padrão BasePage |
| Form | `FormInput` com validação yup |
| Botão | `BaseButton` padrão |
| Erro | Mensagem vermelha se login falhar |

---

### `/admin/worker/cashier` (P3)

| Aspecto | Valor |
|---------|-------|
| Fundo | `bg-gray-200` |
| Layout | Igual shopping (produtos + footer) |
| Footer CTA | "Informar pulseira" |
| ProductCards | `CashierProductCard` (variante management) |

---

### `/admin/worker/mounter` (P3)

| Aspecto | Valor |
|---------|-------|
| Fundo | Padrão |
| Cards fila | `BaseCard` com status colorido |
| Status texto | `getPhraseByStatus()` |
| Socket indicator | Similar checkout |

---

### `/admin/worker/manager` e sub-rotas (P3)

| Aspecto | Valor |
|---------|-------|
| Fundo | `bg-gray-50` |
| Cards | `ShowDataCard`, `LastSalesCard`, `WorkerCard` |
| Divisores | `bg-gray-300` |
| Botões ação | `bg-brand-pink-1` |

---

### `/admin/worker/doorman` (P3)

| Aspecto | Valor |
|---------|-------|
| Fundo | `bg-gray-50 p-6` |
| Form busca CPF | Inputs padrão |

---

## Estilo dos modais

| Modal | Visual |
|-------|--------|
| Todos (bottom sheet) | Drawer branco, slide up, borda top arredondada |
| `RegisterModal` | Google button com borda cinza, logo Google |
| `PendentDataModal` | Inputs altos (`h-12`), botão com `anim-bg-gradient` |
| `AddCardWalletModal` | Preview cartão 3D (`CreditCard` flip), gradiente roxo no card |
| `DefinePaymentModal` | `InstallmentCard` selecionável, `PaymentMethodCard` |
| `ChoosePaymentMethodModal` | Botão PIX azul (`#00A3E9`), cartão rosa (`brand-pink-1`) |
| `AuthenticateCardModal` | Texto explicativo + input `R$ 0,00` |
| `BuyInviteModal` | Resumo festa + preço |
| QR modals | QR centralizado, timer de expiração |

### ModalHeader

Título centralizado + ícone X para fechar. Alguns têm seta voltar (`MdKeyboardArrowLeft`).

---

## Padrões de layout recorrentes

| Padrão | Onde |
|--------|------|
| Footer fixo com CTA | Shopping, cart, cashier |
| Header com back | Cart, checkout, management |
| Scroll horizontal de produtos | Shopping, store, cashier |
| `max-w-lg` centralizado | Footer, modais (mobile-first) |
| `#html-div` className dinâmico | Quase todas as páginas definem fundo global |
| `localStorage` para fundo | Não — apenas `partyId`, `purchaseHistory`, modais info |

---

## Responsividade

- Layout **mobile-first** (max-width ~lg no footer)
- `AddCardWalletModal`: flip do cartão apenas em mobile com tela alta (≥800px)
- Landing: seções full-width com padding responsivo

---

## Dark mode

`@custom-variant dark` definido em `globals.css`, mas **não há toggle** de tema. Cores escuras usadas pontualmente (invite, landing) via classes diretas, não via dark mode.

---

## Referências

- Tema: `src/app/globals.css`
- Logos: `src/utils/getTapLogo.ts`
- Comportamento modais: [comportamento-modais.md](./comportamento-modais.md)
