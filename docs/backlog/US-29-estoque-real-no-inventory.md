# US-29 — Estoque real no inventory

**Tier:** 5 (produto)
**Tipo:** Funcionalidade ausente
**Depende de:** US-22 (catálogo e identidade de produto), US-28 (idempotência confiável)
**Relacionada:** US-12 (liberação por timeout)

---

## História

> Como **dono da loja**,
> quero **que a reserva de estoque dependa do saldo real de cada produto**,
> para que **o sistema recuse pedidos sem estoque e nunca venda o mesmo item duas vezes**.

---

## Contexto e evidência

- `ReserveInventoryHandler` decide o resultado com `Math.random() >= 0.15` ("Simulação: ~85% sucesso") e persiste a reserva com os itens do pedido. Não consulta nenhum saldo.
- O schema do `inventory` tem `InventoryReservation` e `InventoryReservationItem`, mas **nenhuma tabela de saldo** por produto e loja.
- `confirm` e `release` só mudam o status da reserva; não movem quantidade.
- Não há endpoint nem evento para entrada de estoque, ajuste ou consulta de disponibilidade.

---

## Escopo

### Dentro

1. Modelo de saldo: `StockItem` por `(shopId, productId)` com `onHand`, `reserved` e versão para controle otimista.
2. Reserva atômica: dentro do `@Transactional`, verificar `onHand - reserved >= quantidade` para todos os itens e reservar tudo ou nada. Concorrência tratada por versão ou `UPDATE ... WHERE` condicional.
3. `confirm` baixa `onHand` e `reserved`; `release` devolve `reserved`.
4. Motivo de falha estruturado (`OUT_OF_STOCK` com o produto), propagado em `inventory.failed`.
5. Entrada e ajuste de estoque (comando de domínio e evento `inventory.stock-adjusted`).
6. Remover a simulação aleatória, ou deixá-la atrás de flag explícita de demo (`INVENTORY_SIMULATE_FAILURE_RATE`).
7. Seed de estoque para dev e para o webclient.

### Fora

- Multi-depósito, lotes e validade.
- Reposição automática.
- Preço e catálogo (US-22).

---

## Critérios de aceite

1. Dois pedidos simultâneos pelo último item: exatamente um reserva, o outro recebe `inventory.failed`.
2. Reserva multi-item com um item sem saldo não reserva nenhum dos outros.
3. Fluxo `reserve → confirm` reduz `onHand`; `reserve → release` restaura `available`.
4. Reentrega do mesmo comando não reserva duas vezes (dedupe + unicidade `orderId`).
5. Sem a flag de simulação, nenhuma falha acontece sem causa de estoque.
6. Testes de agregado e de integração com Postgres, incluindo concorrência.

---

## Notas técnicas

- Escolher entre agregado `StockItem` por produto (granular, concorrência melhor) e agregado de estoque da loja (simples, contenção alta). Recomendação: por produto, com ordenação determinística dos ids na reserva para evitar deadlock.
- Eventos novos exigem entradas no catálogo de `docs/servicos-e-eventos.md` e labels no monitor do webclient (`event-labels.ts`).
- O watchdog (US-12) depende de `release` ser seguro de repetir: garantir idempotência por reserva.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Deadlock em reservas multi-item | Ordenar itens por `productId` |
| Saldo divergente por falha parcial | Tudo dentro de uma transação; teste de crash entre reserva e publicação |
| Quebra da demo que depende dos 15% de falha | Flag de simulação documentada |
