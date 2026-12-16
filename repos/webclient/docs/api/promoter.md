# API — Promoter

Gestão de convites por promotores.

## POST /promoter/create-invite/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Prioridade** | P1 |
| **Chamado por** | `InviteModal.tsx` |

**Request:** `{ phone: string, name?: string }`

Envia convite para telefone.

---

## GET /promoter/get-invites-data/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Prioridade** | P1 |
| **Chamado por** | `invite/[partyId]/management/page.tsx` |

**Response usada:**
- `amountOfInvites`
- `amountOfBuyers`
- `bonusInCents`
- `percentageOfBuyers`
- Lista de convidados (`id`, `name`, `status`, `boughtIngress`)
