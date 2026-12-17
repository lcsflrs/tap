# US-22 — Preço e catálogo autoritativos no backend

**Tier:** S (segurança pré-lançamento)
**Tipo:** Correção de domínio / segurança
**Depende de:** US-21 (identidade do chamador)
**Relacionada:** US-29 (estoque real), US-30 (integração do webclient)

---

## História

> Como **operador da loja**,
> quero **que o total de um pedido seja calculado a partir do preço cadastrado no backend**,
> para que **um cliente não consiga pagar menos adulterando o request**.

---

## Contexto e evidência

- O `CreateOrderRequest` carrega `ShopProduct` (id, nome, `price_in_cents`) e `product_price_in_cents` por item. O `order` os aceita como verdade: `buildOrderFromCreateInput` monta o agregado e o total é a soma `quantidade × product_price_in_cents` informada pelo cliente.
- Não existe catálogo em nenhum serviço de domínio. No webclient, o catálogo da UI é hardcoded em `entities/product/model/catalog-items.ts` (318 linhas) ou vem do backend legado (`/store/shop-catalog`).
- O `inventory` recebe `productId` e `productName` na saga, mas não conhece produto nem preço.
- O hash de idempotência inclui o preço enviado, então um preço adulterado simplesmente gera um pedido novo, legítimo para o sistema.

---

## Escopo

### Dentro

1. Decidir **quem é dono do catálogo** (preço e disponibilidade comercial): serviço novo (`catalog`), `partner` (shop/bar) ou módulo no `order`. Registrar em ADR.
2. Contrato: `CreateOrderRequest` passa a enviar só `product_id` + `quantity` (e `shop_id`). Preço e nome são resolvidos no servidor.
3. Validação no `createOrder`: produto existe, pertence à loja informada, está ativo, quantidade positiva e dentro de um teto configurável.
4. O preço aplicado fica congelado no `OrderItem` no momento da criação (já existe `unitPriceInCents`).
5. Rejeitar o pedido com erro claro quando o produto for inválido.

### Fora

- Promoções, cupons e impostos.
- Gestão (CRUD) do catálogo pelo backoffice.
- Reserva e saldo de estoque (US-29).

---

## Critérios de aceite

1. Um request com preço diferente do cadastrado ou é ignorado nesse campo (campo removido do contrato), e o total é calculado pelo preço do backend.
2. Produto inexistente, de outra loja ou inativo → erro 4xx sem criar pedido nem evento.
3. O total em `order.created` e `order.payment-requested` bate com o preço cadastrado.
4. Alterar o preço depois não muda pedidos já criados.
5. Testes de handler (`create-order.handler.spec.ts`) para cada rejeição e para o cálculo; teste do agregado inalterado (continua puro).
6. Hash de idempotência recalculado sem preço enviado pelo cliente.

---

## Notas técnicas

- **Síncrono vs. por evento.** A resolução de preço precisa acontecer no `createOrder` (síncrona, antes da transação). Uma consulta gRPC a um serviço de catálogo cria acoplamento síncrono novo; a alternativa é uma réplica local de leitura mantida por eventos. Decidir no plano e registrar no ADR.
- **Compatibilidade.** Tirar campos do `.proto` quebra clientes. Aceitar o campo antigo por uma versão, ignorando-o, e marcar `BREAKING CHANGE` na remoção.
- Considerar `ProductId` como VO no domínio do `order`.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Catálogo vira ponto único de falha do `createOrder` | Timeout curto, cache local e erro 503 explícito |
| Webclient depende do catálogo hardcoded | Entregar junto com US-30 ou manter um seed no backend |
