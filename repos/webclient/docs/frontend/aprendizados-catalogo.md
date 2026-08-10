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

## O que implementar a seguir (ordem)

Ordem sugerida a partir do que o catálogo/carrinho já ensinou — do mais próximo do fluxo feliz ao restante do P0:

| # | Item | Por quê agora |
|---|------|----------------|
| 1 | CTA no `CartSheet` → criar pedido (GraphQL / fluxo `#/cadastrar`) | Carrinho já tem linhas + total; falta fechar o loop |
| 2 | Feedback pós-pedido (toast / ir ao monitor) | Valida a saga EDA ponta a ponta |
| 3 | Ordenação por `purchaseHistory` (ou equivalente) | Legado já prova que melhora o “o que pedir primeiro” |
| 4 | Auth + payment token (P0 docs) | Só depois do loop catálogo → pedido estável |
| 5 | Checkout QR + WebSocket | Depende de auth/pagamento |

Detalhe P0 completo: [prioridades.md](../prioridades.md).

## Referências de código

- Overlay: `src/features/cart/ui/CartSheet.tsx`
- FAB: `src/features/cart/ui/CartFab.tsx`
- Stagger: `src/pages/catalog/lib/use-staggered-fade.ts`
- Estilos legado por tela: [ui-estilos.md](./ui-estilos.md)
- Modais legado: [comportamento-modais.md](./comportamento-modais.md)
