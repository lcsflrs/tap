# US-30 — Ligar o checkout do webclient ao fluxo EDA

**Tier:** 5 (produto)
**Tipo:** Integração / decisão de produto
**Depende de:** US-21 (auth no gateway), US-22 (catálogo e preço no backend)
**Relacionada:** US-24 (realtime autenticado)

---

## História

> Como **cliente da loja**,
> quero **que a compra feita no checkout passe pela saga de pedidos (estoque → pagamento → confirmação)**,
> para que **o fluxo real use a arquitetura que o sistema construiu, e não um backend paralelo**.

---

## Contexto e evidência

- `CheckoutPage` (e `shared/api/tap/tap-api.ts`) fala com um backend **legado** via `VITE_TAP_API_URL`: `POST /signin/google`, `GET /store/shop-catalog/:id`, `POST /customer/create-order`, `GET /payment/special-token`, além de Socket.IO. É por isso que `axios` e `socket.io-client` estão nas dependências.
- O `createOrder` GraphQL do `api-gateway` (o caminho EDA) só é usado por `CadastrarPedidoPage`, com payload aleatório (`build-random-order-payload.ts`, `customerId = randInt(1, 9999)`).
- A wallet (`features/payment/api/wallet.client.ts`) já usa o gateway GraphQL, enquanto o pedido real usa REST: **dois backends coexistem** na mesma jornada.
- O token é guardado em `localStorage`, assim como `purchaseHistory` e `actual-shop-id`.
- O webclient tem **0 testes**.

---

## Escopo

### Dentro

1. Decidir o destino do backend legado: migrar o fluxo de compra para o EDA, ou manter o legado e tratar o EDA explicitamente como laboratório. **Registrar em ADR antes de implementar.**
2. Se migrar:
   - `CheckoutPage` cria pedido via mutation `createOrder` com `idempotencyKey` (UUID por tentativa de checkout, reaproveitado em retries);
   - acompanhar a saga via subscription filtrada por `correlationId` (US-24), com fallback de polling no `orderById`;
   - estados de UI para `PROCESSING`, `COMPLETED` e `FAILED` com `failurePhase` e motivo;
   - catálogo vindo do backend (US-22), removendo `catalog-items.ts`.
3. Login unificado: um único mecanismo de sessão (hoje há `signin/google` legado e `signInGoogle` no gateway).
4. Remover `socket.io-client` e `axios` quando o legado sair; remover dados de compra do `localStorage`.
5. Testes de componente e de integração para o fluxo de checkout (infraestrutura de teste do front ainda não existe).

### Fora

- Redesenho visual.
- Migração de dados do backend legado.

---

## Critérios de aceite

1. Uma compra feita no checkout gera `order.created` e avança pela saga; o monitor mostra a sequência para esse `correlationId`.
2. Duplo clique em "pagar" ou retry de rede devolve o mesmo pedido (idempotência).
3. Falha de pagamento mostra a mensagem correta e o estoque aparece liberado.
4. Sem o backend legado configurado, o webclient funciona (ou a decisão do ADR está documentada).
5. Há ao menos testes para o hook de criação de pedido e para o mapeamento de estados da saga.

---

## Notas técnicas

- A saga é assíncrona: a UI precisa de um modelo de "pedido em andamento" e tolerar demora. O watchdog (US-12) define o pior caso.
- Guardar o token em cookie `HttpOnly` exige que o gateway seja a origem da sessão; avaliar junto com US-23.
- O webclient já tem `idempotencyKey` no tipo de entrada (`entities/order/model/types.ts`) e o gera em `CadastrarPedidoPage`; reaproveitar.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Migração "big bang" quebra a compra em produção | Feature flag por loja, rodando EDA e legado lado a lado |
| Dependência dos recursos do legado (saldo, QR, cartão especial) | Inventariar endpoints do `tap-api.ts` e mapear cada um antes de decidir |
