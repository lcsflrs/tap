# US-24 — Autenticação e escopo de dados na subscription do realtime

**Tier:** S (segurança pré-lançamento)
**Tipo:** Correção de segurança
**Depende de:** US-21 (identidade) e US-23 (JWT)
**Relacionada:** US-19 (PubSub externo no `realtime`)

---

## História

> Como **cliente**,
> quero **que a stream de eventos só me mostre o que é meu**,
> para que **meus pedidos e pagamentos não sejam visíveis a quem se conectar ao WebSocket**.

---

## Contexto e evidência

- `repos/realtime` liga uma fila exclusiva com binding `#` e publica tudo no PubSub. A subscription `domainEvents` aceita `correlationId`, `eventTypes` e `producers` como filtros **opcionais**; sem filtro, o cliente recebe o sistema inteiro.
- Não há nenhuma verificação de identidade no handshake do `graphql-ws` (nem `onConnect`, nem guard).
- Cada evento sai com `payloadJson` completo (itens, valores, ids de cliente e de pedido, motivos de falha de pagamento).
- O CORS configurado em `main.ts` só vale para HTTP. Não protege WebSocket.
- O monitor do webclient depende exatamente desse comportamento "ver tudo" (é uma ferramenta de demonstração).

---

## Escopo

### Dentro

1. Verificar o JWT no `onConnect` do `graphql-ws` e rejeitar conexões sem token válido.
2. Separar **dois modos**:
   - **cliente**: o filtro por dono é obrigatório e aplicado no servidor (o evento precisa carregar ou permitir resolver o `customerId`);
   - **monitor/operador**: stream completa, acessível só com um papel explícito ou habilitada por flag de ambiente (`REALTIME_MONITOR_ENABLED`), desligada por padrão fora de dev.
3. Resolver o dono do evento: incluir `customerId` no `metadata` do envelope (campo opcional, compatível) ou manter um mapa `correlationId → customerId` populado a partir de `order.created`. Decidir no plano.
4. Redigir campos sensíveis do `payloadJson` para o modo cliente.
5. Limites: número máximo de subscriptions por conexão e por usuário.

### Fora

- PubSub distribuído (US-19).
- Replay histórico de eventos (usar `eventTimeline` autenticado da US-21).

---

## Critérios de aceite

1. Conexão sem token ou com token inválido é recusada no handshake.
2. Cliente A assinando sem filtro recebe só eventos dos próprios pedidos; passando o `correlationId` de B não recebe nada.
3. O modo monitor completo só funciona com o papel/flag; com a flag desligada, o webclient mostra erro claro.
4. O `payloadJson` do modo cliente não contém campos marcados como sensíveis.
5. Testes de unidade do filtro de subscription (hoje o `realtime` tem **0** testes) e um teste de handshake.

---

## Notas técnicas

- O `metadata` do envelope já existe e é aberto (`Record<string, unknown>`); acrescentar `customerId` é aditivo e não exige bump de `eventVersion`. Mas consumidores antigos de eventos já na fila não terão o campo.
- A abordagem do mapa em memória falha em restart do `realtime`; aceitável se o cliente reconectar e re-consultar o `eventTimeline`.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Perder a ferramenta de monitor usada na demonstração | Modo monitor por flag, documentado |
| Vazamento por campo novo adicionado depois ao payload | Allowlist de campos no modo cliente, não denylist |
