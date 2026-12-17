# US-21 — Autenticação e autorização nas operações de pedido do gateway

**Tier:** S (segurança pré-lançamento)
**Tipo:** Correção de segurança
**Depende de:** nada para a parte do gateway; US-22 para o preço
**Relacionada:** US-19 (esta US detalha a parte "auth no `api-gateway`"; rate limiting continua lá), US-23 (segredos), US-24 (realtime)

---

## História

> Como **cliente autenticado**,
> quero **que só eu consiga criar e consultar os meus pedidos**,
> para que **ninguém crie pedidos em meu nome nem leia dados de pedidos alheios**.

---

## Contexto e evidência

Na revisão de arquitetura (dez/2026), no `api-gateway`:

- `OrderResolver` (`createOrder`, `orderById`) e `EventTimelineResolver` (`eventTimeline`) **não têm guard**. O único `@UseGuards(GqlAuthGuard)` do gateway está em `wallet.resolver.ts`.
- `customerId` chega no `CreateOrderInput` e é repassado ao `order` sem comparação com a identidade do token. Qualquer chamador cria pedido para qualquer `customerId`.
- `orderById` recebe só o `id`: quem souber ou adivinhar o UUID lê o pedido (IDOR).
- `eventTimeline(correlationId)` devolve o `payload_json` de cada evento do fluxo, sem checar quem pergunta.
- O `GqlAuthGuard` e o decorator `CurrentCustomerId` já existem e são usados pela wallet; falta aplicá-los.
- O `order` expõe também GraphQL em `:4002` (ADR-003) e gRPC em `:50052`, ambos sem autenticação. O gateway é hoje a única barreira, e ela está aberta.

---

## Escopo

### Dentro

1. Aplicar `GqlAuthGuard` a `createOrder`, `orderById` e `eventTimeline`.
2. Derivar `customerId` do JWT (`CurrentCustomerId`). Remover `customerId` do `CreateOrderInput` público ou ignorá-lo; se vier e divergir do token, rejeitar com 403.
3. Autorização de leitura: `orderById` e `eventTimeline` só retornam dados do dono. Decidir no plano onde a checagem vive (ver notas).
4. Mensagens de erro que não permitam enumerar pedidos (404 igual para "não existe" e "não é seu").
5. Ajustar o webclient (`CadastrarPedidoPage` e `map-order-form-to-input`) para parar de enviar `customerId` e enviar o `Authorization`.
6. Restringir o acesso de rede ao GraphQL `:4002` e ao gRPC do `order` (bind em interface interna no `.env.example` e documentação), já que o gateway deixa de ser o único ponto de verificação.

### Fora

- Rate limiting e limites de complexidade do GraphQL (US-19).
- Troca do mecanismo de JWT (US-23).
- mTLS/auth entre serviços (decidir em ADR separado quando houver ambiente de lançamento).

---

## Critérios de aceite

1. `createOrder` sem `Authorization` retorna `UNAUTHENTICATED`; com token inválido ou expirado, idem.
2. Com token válido do cliente A, `createOrder` cria o pedido com `customerId = A`, independentemente do que o body disser. Um `customerId` diferente de A no input é rejeitado.
3. Cliente B consultando `orderById` de um pedido de A recebe o mesmo erro de um id inexistente.
4. `eventTimeline` com `correlationId` de um fluxo de A, chamado por B, devolve vazio ou o mesmo erro do item 3.
5. A idempotência (`customerId + idempotencyKey`) continua funcionando, agora com `customerId` vindo do token.
6. Testes no gateway (hoje há **0**): guard aplicado em cada resolver e cenários A/B acima, com o `OrderClient` mockado.
7. Teste no `order` cobrindo a regra de dono, se a checagem ficar lá.

---

## Notas técnicas

- **Onde checar o dono (decidir no plano).** O gateway não tem dados de pedido (ADR-006). Duas opções: (a) `GetOrderByIdRequest` e `GetEventTimelineRequest` ganham `customer_id` e o `order` valida; (b) o gateway busca e compara o `customerId` da resposta, o que exige expô-lo em `OrderResponse`. A (a) mantém a regra de negócio no serviço de domínio, e é a recomendada. Mexe em `.proto`, então seguir `bun run contracts:generate` e marcar `BREAKING CHANGE` se necessário.
- **Tipo do id.** `customer_id` é `int32` no `order.proto` e `User.id` do `auth` é `Int autoincrement`: ids sequenciais e enumeráveis. Não é um problema se a autorização estiver correta, mas é mais um motivo para não depender de "ninguém sabe o id".
- O `eventTimeline` da UI de monitor pode ter uso legítimo sem dono (ambiente de demonstração). Se for mantido, isolar atrás de flag explícita por ambiente.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Quebrar a página `CadastrarPedidoPage`, que gera `customerId` aleatório | Ajustar na mesma entrega; esta página precisa passar a usar um usuário logado ou uma flag de dev |
| `.proto` mudando contrato | `contracts:verify` no CI; atualizar gateway e `order` no mesmo commit |
| Falsa sensação de segurança com `:4002` e `:50052` abertos | Escopo 6 e documentação do bind de rede |
