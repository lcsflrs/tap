# US-25 — Publicação durável e sem perda por falta de fila

**Tier:** 3 (corrigir as garantias)
**Tipo:** Correção de arquitetura / confiabilidade
**Depende de:** nada (mudança contida no `@tap/kernel`)
**Relacionada:** US-11 (retry/DLQ já entregue), US-13 (outbox multi-réplica), US-12 (watchdog)

---

## História

> Como **operador do sistema**,
> quero **que uma mensagem confirmada pelo broker nunca se perca por restart do RabbitMQ nem por falta de fila ligada**,
> para que **o outbox marcar `PUBLISHED` signifique de fato "entregue a pelo menos uma fila"**.

---

## Contexto e evidência

Em `repos/kernel/src/infrastructure/rabbitmq/rabbitmq.service.ts`:

1. `publish` usa apenas `{ contentType: 'application/json' }`. Sem `persistent: true` a mensagem tem `delivery_mode=1`: mesmo em fila durável, **some num restart do broker**. As publicações de retry e DLQ (`publishToRetry`, `publishToDlq`) já usam `persistent: true`, então só o caminho principal está desprotegido.
2. Sem `mandatory: true` (nem handler de `return`), uma mensagem sem nenhuma fila ligada à routing key é **confirmada e descartada**. As filas dos consumidores só são declaradas quando cada serviço sobe (`subscribe` → `assertQueue` + `bindQueue`). Se o `order` publicar `order.inventory-reservation-requested` antes de o `inventory` ter subido pela primeira vez (ou depois de a fila ser apagada), o evento se perde e o outbox registra `PUBLISHED`.
3. `compose.yaml` não monta volume no RabbitMQ; qualquer restart do container apaga filas e mensagens (aceitável em dev, mas esconde o problema 1).
4. O worker confia no retorno de `channel.publish` (confirm do `ChannelWrapper`); não há log nem métrica para mensagem devolvida.

---

## Escopo

### Dentro

1. Publicar sempre com `persistent: true` (e `messageId = eventId`, `timestamp`, headers `x-tap-*` já usados no retry, para rastreio).
2. Publicar com `mandatory: true` e tratar `basic.return`: tratar como falha de publicação (o outbox mantém `PENDING` e conta a tentativa) em vez de sucesso.
3. Declarar as filas de consumo cedo o bastante: opções a decidir no plano (ver notas).
4. Métrica/log para mensagens devolvidas e para linhas do outbox que atingem `FAILED`.
5. Volume nomeado para o RabbitMQ no `compose.yaml` (dev), com nota de como resetar.

### Fora

- Quorum queues e clusterização do broker.
- Replay da DLQ (continua manual).

---

## Critérios de aceite

1. Teste de unidade do `RabbitmqService.publish` verificando `persistent`, `mandatory` e `messageId`.
2. Com o exchange sem nenhuma fila ligada à routing key, o `publish` falha, a linha do outbox continua `PENDING` com `attempts` incrementado e `lastError` explicativo; ao subir o consumidor, a mensagem é entregue no ciclo seguinte.
3. Reiniciar o container do RabbitMQ (com o volume) não perde mensagens já publicadas e não consumidas.
4. Um cenário manual ou de integração: subir só o `order`, criar pedido, subir o `inventory` depois; o pedido avança.
5. `scripts/verify-dlq.sh` continua passando.

---

## Notas técnicas

- **Declaração antecipada das filas.** Alternativas: (a) cada serviço publicador declara as filas dos consumidores conhecidos (acopla); (b) um passo de provisionamento de topologia (script ou módulo `topology` no kernel) declara todas as filas e bindings no deploy; (c) manter o `mandatory` e aceitar que o outbox retente até a fila existir. A (c) é a mais simples e já resolve a perda; (b) é a mais limpa para produção.
- `mandatory` exige que o canal confirm trate o evento `return`; conferir como o `amqp-connection-manager` expõe isso.
- Cuidado com o `realtime`: a fila efêmera dele pode não existir e isso **não** deve falhar a publicação, pois há outros consumidores. `mandatory` só falha se *nenhuma* fila receber. Num sistema onde sempre há consumidores nomeados, isso é o comportamento desejado.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Eventos sem consumidor (como `order.completed`, que só o `realtime` lê) passam a falhar quando o `realtime` está fora | Declarar uma fila durável de auditoria, ou excluir essas routing keys do `mandatory`, com lista explícita |
| Backlog de `PENDING` crescendo com broker fora | Alarme no health (ver US-17) e `OUTBOX_MAX_ATTEMPTS` revisto |
