# Módulo: Gestão Operacional (Workers)

**Prioridade:** P3

## Resumo

Painel para equipe do bar: login por código de acesso, venda de fichas no caixa, fila real-time de pedidos, atendimento e gestão da festa.

## Tipos de worker

Definidos em `src/types/worker-type.enum.ts`:

| Tipo | Enum | Tela | Função |
|------|------|------|--------|
| Vendedor de Ficha | `CASHIER` | `/admin/worker/cashier` | Vende fichas no balcão |
| Montador do Bar | `MOUNTER` | `/admin/worker/mounter` | Fila real-time de tokens |
| Atendente do Bar | `READER` | `/admin/worker/processing/[token]` | Monta pedido do token |
| Gerente | `MANAGER` | `/admin/worker/manager/*` | Métricas, lotes, workers, entrada |

## Auth de workers

**Rota:** `/admin`

```ts
POST /worker/login
Body: { partyId, accessCode }
Response: { accessToken }  // JWT
```

JWT decodificado (`jwt-decode`):
```ts
{ id, name, partyId, type, token, place? }
```

Armazenado em:
- Redux management store (`authSlice`)
- `localStorage` como `worker_access_token`

Redirecionamento pós-login por `type`:
- `mounter` → `/admin/worker/mounter`
- `reader` → `/admin/worker/processing/...`
- `manager` → `/admin/worker/manager`
- `cashier` → `/admin/worker/cashier`

## Redux store separado

`src/app/(management)/store/store.ts`:
- `auth` — worker JWT e dados
- `party` — produtos
- `order` — pedido do caixa (produtos + pulseira)

## Caixa (`/admin/worker/cashier`)

1. `GET /party/1` — **hardcoded partyId 1**
2. Seleciona produtos (mesmo UI de shopping)
3. Informa número da pulseira (`CashierBraceletNumberModal`)
4. Escolhe método (`CashierChooseMethodModal`)
5. `POST /payment-token/cashier-create` — cria token para o cliente

Context: `cashier.tsx` — estado do pedido e modais.

## Montador (`/admin/worker/mounter`)

Fila real-time via Socket.IO:

| Evento | Direção | Ação |
|--------|---------|------|
| `new_token_party_{partyId}` | Server → Client | Adiciona token à fila |
| `update_token_party_{partyId}` | Server → Client | Atualiza status do token |

**Hardcoded:** `partyId = 1`, socket URL `https://hml.api.tapapp.com.br/`

Exibe cards com `IPaymentToken` e status via `getPhraseByStatus`.

## Atendente (`/admin/worker/processing/[token]`)

1. `POST /payment/read-qrcode` — lê token (Bearer worker JWT)
2. `POST /payment/get-products-by-token` — produtos do pedido
3. UI para montar/entregar pedido
4. Atualiza `serviceStatus` do token

**Versão teste:** `(test)/processing/[token]` usa GET em vez de POST.

## Gerente (`/admin/worker/manager`)

### Dashboard principal

`GET /party/management/analyze/3` — **hardcoded partyId 3**

Métricas: ingressos vendidos, pulseiras, etc.

### Sub-rotas

| Rota | Função | API |
|------|--------|-----|
| `/manager/sales-history` | Últimas vendas | `GET /party/management/last-sales` |
| `/manager/manage-workers` | Lista/adiciona workers | `GET/POST /worker/manager/*` |

### Modais de gestão

| Modal | API |
|-------|-----|
| `AuthorizeEntriesModal` | `POST /party/management/authorize-entry/{partyId}` |
| `ManageBatchesModal` | `GET/POST /party/get-batches`, `set-actual-batch` |
| `ManageProductsModal` | `GET/POST /party/products-associated/{partyId}` |
| `IngressViaPixModal` | `POST /payment/buy-ingress-pix/{partyId}` |
| `IngressPendentDataModal` | `POST /party/fill-pendent-data/{partyId}` |
| `AddWorkerModal` | `POST /worker/manager/add-worker/` |

## Porteiro (`/admin/worker/doorman`)

1. Busca CPF: `POST /party/search-document-data/{partyId}`
2. Valida dados pendentes do convidado
3. Preenche dados: `POST /party/fill-pendent-data/{partyId}`

## Rotas de teste

| URL | Função |
|-----|--------|
| `/admin/(test)/queue` | Fila socket (teste) |
| `/admin/(test)/processing/[token]` | Processamento (versão GET) |

## API

Ver [api/worker.md](../api/worker.md), [api/party.md](../api/party.md), [api/payment-token.md](../api/payment-token.md).

## Critérios de aceite

- [ ] Worker loga com partyId + código
- [ ] Caixa cria ficha para cliente com pulseira
- [ ] Montador vê fila atualizar em real-time
- [ ] Atendente processa token e vê produtos
- [ ] Gerente vê métricas, gerencia workers e lotes
- [ ] Porteiro busca CPF e valida entrada

## Notas para novo repo

- Parametrizar todos os `partyId` hardcoded
- Unificar socket URL via env
- Consolidar versões test/production de processing
- Avaliar se management precisa de store Redux separado ou pode usar TanStack Query
