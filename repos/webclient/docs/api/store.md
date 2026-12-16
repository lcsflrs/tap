# API — Store

## GET /store/shop-catalog/{shopId}

| Campo | Valor |
|-------|-------|
| **Auth** | Nenhuma |
| **Prioridade** | P2 |
| **Chamado por** | `store/products/[shopId]/page.tsx` |

**Response usada:** catálogo de produtos da loja (mesmo shape de `ProductProps[]`).

Equivalente ao `GET /party/{partyId}` mas escopado por `shopId`.
