# API — Worker

Autenticação e gestão da equipe operacional.

## POST /worker/login

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P3 |
| **Chamado por** | `admin/page.tsx` |

**Request:**
```json
{ "partyId": "1", "accessCode": "codigo" }
```

**Response:**
```json
{ "accessToken": "jwt..." }
```

JWT payload: `{ id, name, partyId, type, token, place? }`
Tipos: `mounter`, `reader`, `manager`, `cashier`

---

## GET /worker/manager/get-all-party-worker/{partyId}

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (worker JWT) |
| **Prioridade** | P3 |
| **Chamado por** | `manage-workers/page.tsx` |

Lista workers da festa.

---

## POST /worker/manager/add-worker/

| Campo | Valor |
|-------|-------|
| **Auth** | Bearer (worker JWT) |
| **Prioridade** | P3 |
| **Chamado por** | `AddWorkerModal.tsx` |

Adiciona novo worker (nome, tipo, gera QR de login).
