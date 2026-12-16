# API — Party

## Catálogo

### GET /party/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P0 |
| **Chamado por** | `shopping/[partyId]/page.tsx`, `fast-shopping`, `cashier` (hardcoded `/party/1`) |

**Response usada:** `content.party.stock` → `ProductProps[]`

---

### GET /party/info/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P1 |
| **Chamado por** | `BuyInviteModal.tsx` |

Dados da festa para compra de ingresso (nome, preço, etc.).

---

### GET /party/recommended-tokens/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (comentado) |
| **Prioridade** | — |
| **Status** | `comentado` |

Código comentado em `shopping/page.tsx`. Fichas rápidas por recomendação.

## Management

### GET /party/management/analyze/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (worker) |
| **Prioridade** | P3 |
| **Chamado por** | `manager/page.tsx` (hardcoded partyId `3`) |

Métricas do dashboard do gerente.

---

### GET /party/management/last-sales

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (worker) |
| **Prioridade** | P3 |
| **Chamado por** | `sales-history/page.tsx` |

Lista de vendas pagas recentes.

---

### POST /party/management/authorize-entry/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Comentado no código |
| **Prioridade** | P3 |
| **Chamado por** | `AuthorizeEntriesModal.tsx` |

Autoriza entrada de convidado.

---

### POST /party/search-document-data/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P3 |
| **Chamado por** | `doorman/page.tsx` |

Busca dados por CPF na entrada.

---

### POST /party/fill-pendent-data/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P3 |
| **Chamado por** | `IngressPendentDataModal.tsx` (hardcoded partyId `3`) |

Preenche dados pendentes de convidado.

---

### GET /party/products-associated/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P3 |
| **Chamado por** | `ManageProductsModal.tsx` |

Lista produtos associados à festa.

---

### POST /party/products-associated/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P3 |
| **Chamado por** | `ManageProductsModal.tsx` |

Atualiza produtos associados.

---

### GET /party/get-batches/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P3 |
| **Chamado por** | `ManageBatchesModal.tsx` |

Lista lotes de ingressos.

---

### POST /party/set-actual-batch/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P3 |
| **Chamado por** | `ManageBatchesModal.tsx` |

Define lote ativo.
