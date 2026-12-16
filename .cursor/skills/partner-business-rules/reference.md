# Partner — referência da investigação

## Vocabulário alvo (catálogo final usa só estes nomes)

| Código | Significado |
|---|---|
| **Partner** | Quem contratou a Tap (bar, casa, produtora). Não é Seller IOPay. |
| **Seller** | Só no adapter de pagamento (`io_seller_id`). Partner *pode ter* um sellerId. |
| **Operation** | Onde o Tap roda. `kind`: `EVENT` (festa) ou `ESTABLISHMENT` (bar/loja permanente). |
| **Ticketing** | Serviço opcional de ingresso. Agregado existe **só se estiver ligado**. |
| **Ticket** | Credencial de entrada. Na UI: ingresso. Nunca nomear o agregado `Ingress`. |
| **Bar** | Serviço opcional de consumo (catálogo, ficha, caixa, montador, atendente). Não é o tipo do Partner. |
| **Ficha** | QR / snapshot do carrinho **antes da cobrança**. Gerar ficha não cobra. |
| **Order** | Pedido comercial. Ficha vira Order quando o operacional **lê** o QR. Ingresso já nasce como Order na compra. |

Proibidos como nome de agregado: Store, Shop, Venue, Party, Tab, Merchant, Tenant.

Combinações válidas de uma Operation: só Ticketing; só Bar; os dois (`Bar.requiresValidTicket` só se Ticketing estiver `ACTIVE`). Loja antiga = `Operation(ESTABLISHMENT)` + `Bar`.

## O que não é `partner`

| Serviço | Fica lá |
|---|---|
| `auth` | Identidade, JWT (customer / depois owner e worker) |
| `order` | Agregados `Ficha` e `Order`; saga; atendimento pós-pago |
| `payment` | Captura, wallet, PIX/saldo, Seller IOPay |
| `inventory` | Catálogo/estoque do **Bar**. Lote de ingresso não é SKU daqui |
| `api-gateway` | BFF puro (ADR-006) |

Saga (ficha **lida** e ingresso): `Order → reserve → pay → confirm`. Ficha reserva estoque em `inventory`; ingresso reserva vaga no lote (`Ticketing`). `COMPLETED` = pago + capacidade comprometida, não “bebida entregue”.

`partner` (quando existir): sync no molde do ADR-007, sem outbox no v1. Se ingresso sem superlotação exigir Ticketing na saga, **pergunte** — não decida sozinho.

## Legado (investigar aqui)

```
c:/Users/lcsfl/Documents/Projetos/Tap/Repos/tap-api
c:/Users/lcsfl/Documents/Projetos/Tap/Repos/tap-web
c:/Users/lcsfl/Documents/Projetos/Tap/Repos/tap-store
c:/Users/lcsfl/Documents/Projetos/Tap/Repos/tap-sales
```

Índice no tap-eda (não é spec de backend): `repos/webclient/docs/`.

No `tap-api`: `src/modules/party/`, `store/`, `sales/`, `customer/` (incl. `_old/PaymentToken`), `payment/` (incl. `_old`), `auth/`, `src/api/routes/`. Pastas `_old` e rotas novas podem divergir — documente os dois e pergunte qual vale.

Ignore infra (JWT, Socket.IO, `partyId=1`, dual HTTP client) a menos que esconda regra de negócio.

## Já decidido (não reabrir)

- Ficha ≠ Order. Gerar ficha não cobra. Order de ficha nasce na leitura.
- Ingresso não passa por ficha. Mesma saga; reservatório = lote, não inventory de drink.
- Sem serviços `store`, `party`, `wallet`, `ficha`.
- Catálogo de consumo = `inventory`.
- Inventariar ingresso **agora** (composição). Implementação depois começa pela fatia Bar + Operation.

## Formato de cada regra

```
### R-XXX — <título curto>
- **Fonte:** `path` + comportamento observado
- **Ator:** quem dispara
- **Quando:** gatilho
- **Se:** pré-condições
- **Então:** efeito
- **Agregado alvo:** Partner | Operation | Ticketing | Bar | Ficha (order) | Order | auth | payment | inventory | fora
- **Sugestão:** fica | não fica no v1 | depois | dúvida
- **Decisão:** (preencher na validação) fica | não fica | depois | —
- **Pergunta:** (só se sugestão = dúvida)
```

Seções do catálogo, nesta ordem:

1. Partner / onboarding
2. Operation (`EVENT` vs `ESTABLISHMENT`)
3. Ticketing
4. Bar
5. Composição Ticketing + Bar
6. Roster / papéis de worker
7. Parece `partner` mas é outro serviço
8. Explicitamente fora

Fechar com tabela de ids + 5–15 perguntas fechadas que bloqueiam o v1.
