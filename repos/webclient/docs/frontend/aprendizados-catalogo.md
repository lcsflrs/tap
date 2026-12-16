# Aprendizados — Catálogo + Carrinho (Vite)

Lições do rewrite em `repos/webclient` (hash `#/catalog/:id`) e ordem sugerida do que fazer a seguir.

## Já entregue

| Peça | Onde |
|------|------|
| Catálogo por categoria + carousel horizontal | `pages/catalog/` |
| Fade de entrada (seções 250ms, cards 100ms) | `use-staggered-fade.ts` |
| Gradiente leve no fim do carousel | `product-carousel.css` (`::after`) |
| Carrinho Zustand | `features/cart/model/cart.store.ts` |
| FAB + badge de quantidade | `CartFab.tsx` |
| Bottom sheet (lista, +/−, total, limpar) | `CartSheet.tsx` + `CartLineItem.tsx` |
| Brand `#b85cfa` | `--brand` / `bg-brand` / `text-brand` em `index.css` |

## Gotchas (aplicar antes de reinventar)

### 1. Overlay de sheet/modal deve ser `div`, não `button`

`button` + `bg-black/40` + animação de `opacity` tende a parecer claro (face do botão / composição).

```tsx
// ❌
<motion.button className="absolute inset-0 bg-black/40" onClick={onClose} />

// ✅
<motion.div
  role="presentation"
  aria-hidden
  className="absolute inset-0 bg-black/60"
  onClick={onClose}
/>
```

Sheet claro (`bg-white`) + overlay escuro (`bg-black/60`). Não inverter.

### 2. `h1`/`h2` globais em `index.css`

`h2 { color: var(--text-h) }` e tipografia pesada sobrescrevem utilitários Tailwind em títulos. Para títulos de seção do catálogo, preferir classe própria (ex.: `.catalog-carousel-title`) em elemento que não lute com o seletor global — ou evitar `h2` nativo quando o token global não for o desejado.

### 3. Fade da borda do carousel

O `::after` usa `var(--background)` (cinza claro). Em página clara isso é correto; se o fundo da página mudar, o fade precisa acompanhar o mesmo token — senão aparece uma faixa clara “fantasma”.

### 4. Dinheiro do catálogo

Preços no mock vêm como string `R$5,50`. Parse/format em `features/cart/lib/money.ts` (`parseBrlToCents` / `formatCentsToBrl`). Não somar strings.

## Ordenar produtos (legado → portar quando fizer sentido)

No tap-web, `localStorage.purchaseHistory` ordena itens **por frequência de compra** dentro de cada tipo (`GlobalProvider` → `groupedPartyProducts`). Ver [estado.md](./estado.md) e [frontend-p0.md](../frontend-p0.md).

No Vite atual a ordem ainda é a do mock/categoria. **Quando houver histórico real**, reaplicar: mais comprados primeiro na faixa horizontal.

## Fluxo store (em andamento)

Port do fluxo legado documentado em `tap-web/docs/fluxo-store-gerar-ficha.md`:

| Peça | Onde |
|------|------|
| CTA **Gerar Ficha** + guards | `CatalogPage` + `CatalogFooter` |
| Auth Google + pendent-data | `features/auth/` |
| Escolha/confirmação pagamento + create-order | `features/payment/` |
| Checkout QR + Socket.IO `update_order` | `#/store/checkout` |
| Cliente REST Tap | `shared/api/tap/` |

Env: `VITE_TAP_API_URL`, `VITE_GOOGLE_CLIENT_ID`, `VITE_TAP_ENVIRONMENT`.

## O que implementar a seguir (ordem)

| # | Item | Por quê agora |
|---|------|----------------|
| 1 | Ordenação por `purchaseHistory` | Legado já grava no checkout `paid` |
| 2 | Wallet page (`#/store/wallet`) | Saldo/PIX/cartões fora do modal |
| 3 | QR PIX visual no add-balance | Hoje: copia-e-cola |
| 4 | Paridade visual CreditCard preview | Add card simplificado |

Detalhe P0/P2: [prioridades.md](../prioridades.md).

## Referências de código

- Overlay: `src/features/cart/ui/CartSheet.tsx`
- FAB: `src/features/cart/ui/CartFab.tsx`
- Stagger: `src/pages/catalog/lib/use-staggered-fade.ts`
- Estilos legado por tela: [ui-estilos.md](./ui-estilos.md)
- Modais legado: [comportamento-modais.md](./comportamento-modais.md)
