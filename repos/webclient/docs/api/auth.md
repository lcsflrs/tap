# API — Autenticação

## POST /signin/google

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P0 |
| **Chamado por** | `authOptions.ts` (server-side NextAuth callback) |

**Request:**
```json
{ "email": "user@email.com", "fullName": "Nome" }
```

**Response (`content`):**
```json
{
  "token": "jwt...",
  "user": { "id": 1, "name": "...", "email": "...", "image": "..." },
  "status": "pendent",
  "pendent": ["document", "phone"],
  "hasCreditCard": false,
  "hasIngressForPartiesIds": [],
  "partyPromoterIds": [],
  "wasInvitedToPartiesIds": []
}
```

---

## POST /signin/pendent-data

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (customer JWT) |
| **Prioridade** | P0 |
| **Chamado por** | `pendent-data.modal.tsx` |

**Request:**
```json
{ "document": "12345678901", "phone": "11999999999" }
```

**Pós-sucesso:** `session.update()` no frontend.
