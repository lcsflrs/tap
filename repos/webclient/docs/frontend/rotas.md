# Frontend — Mapa de Rotas

Todas as 22 páginas do tap-web. Route groups `(…)` não aparecem na URL.

## Público / Marketing (P3)

| URL | Arquivo | Prioridade |
|-----|---------|------------|
| `/` | `src/app/page.tsx` | P3 |
| `/policy` | `src/app/(policies)/policy/page.tsx` | P3 |

## Party — Convites e eventos (P1)

| URL | Arquivo | Prioridade |
|-----|---------|------------|
| `/invite/[partyId]` | `src/app/(party)/invite/[partyId]/page.tsx` | P1 |
| `/invite/[partyId]/management` | `src/app/(party)/invite/[partyId]/management/page.tsx` | P1 |
| `/event/[partyId]` | `src/app/(party)/event/[partyId]/page.tsx` | P1 |

## Party — Fichas (P0)

| URL | Arquivo | Prioridade | Status |
|-----|---------|------------|--------|
| `/shopping/[partyId]` | `src/app/(party)/(old)/shopping/[partyId]/page.tsx` | P0 | `legado` |
| `/cart` | `src/app/(party)/(old)/cart/page.tsx` | P0 | `legado` |
| `/checkout` | `src/app/(party)/(old)/checkout/page.tsx` | P0 | `legado` |
| `/fast-shopping/[partyId]` | `src/app/(party)/(old)/(test)/fast-shopping/[partyId]/page.tsx` | — | `teste` |

## Store — Loja e wallet (P1–P2)

| URL | Arquivo | Prioridade |
|-----|---------|------------|
| `/store/products/[shopId]` | `src/app/(store)/store/products/[shopId]/page.tsx` | P2 |
| `/store/checkout` | `src/app/(store)/store/checkout/page.tsx` | P2 |
| `/store/wallet` | `src/app/(store)/store/wallet/page.tsx` | P1 |

## Management — Workers (P3)

| URL | Arquivo | Prioridade |
|-----|---------|------------|
| `/admin` | `src/app/(management)/admin/page.tsx` | P3 |
| `/admin/worker/cashier` | `src/app/(management)/admin/worker/cashier/page.tsx` | P3 |
| `/admin/worker/mounter` | `src/app/(management)/admin/worker/mounter/page.tsx` | P3 |
| `/admin/worker/processing/[token]` | `src/app/(management)/admin/worker/processing/[token]/page.tsx` | P3 |
| `/admin/worker/manager` | `src/app/(management)/admin/worker/manager/page.tsx` | P3 |
| `/admin/worker/manager/manage-workers` | `src/app/(management)/admin/worker/manager/manage-workers/page.tsx` | P3 |
| `/admin/worker/manager/sales-history` | `src/app/(management)/admin/worker/manager/sales-history/page.tsx` | P3 |
| `/admin/worker/doorman` | `src/app/(management)/admin/worker/doorman/page.tsx` | P3 |

## Teste (não replicar)

| URL | Arquivo |
|-----|---------|
| `/admin/(test)/processing/[token]` | `src/app/(management)/admin/(test)/processing/[token]/page.tsx` |
| `/admin/(test)/queue` | `src/app/(management)/admin/(test)/queue/page.tsx` |

## API Routes

| URL | Arquivo |
|-----|---------|
| `/api/auth/[...nextauth]` | `src/app/api/auth/[...nextauth]/route.ts` |

## Layouts por grupo

| Grupo | Layout | Providers |
|-------|--------|-----------|
| `(party)` | `src/app/(party)/layout.tsx` | NextAuth, Redux customer, Auth, Payment, ShoppingCart, Global, Information, Invite |
| `(store)` | `src/app/(store)/layout.tsx` | Similar ao party |
| `(management)` | `src/app/(management)/layout.tsx` | Redux management (separado) |
| Root | `src/app/layout.tsx` | Toasts, analytics |

## Diagrama de jornadas

```mermaid
flowchart TB
    subgraph public [Público]
        Landing["/"]
        Policy["/policy"]
    end

    subgraph customer [Cliente]
        Invite["/invite/partyId"]
        Shopping["/shopping/partyId"]
        Checkout["/checkout"]
        Store["/store/products/shopId"]
        Wallet["/store/wallet"]
    end

    subgraph ops [Operacional]
        Admin["/admin"]
        Cashier["/admin/worker/cashier"]
        Mounter["/admin/worker/mounter"]
        Processing["/admin/worker/processing/token"]
        Manager["/admin/worker/manager"]
    end

    Landing --> Invite
    Invite --> Shopping
    Shopping --> Checkout
    Store --> Checkout
    Admin --> Cashier
    Admin --> Mounter
    Admin --> Processing
    Admin --> Manager
```
