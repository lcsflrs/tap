# Receita — Replay manual a partir da DLQ

Quando uma mensagem esgota as tentativas de retry (ou é poison), o kernel a
preserva na fila terminal `tap-eda.dlq`. Não há replay automático — reprocessar
o que já falhou N vezes costuma amplificar o incidente. Este procedimento é
manual e intencional.

## Pré-requisitos

- RabbitMQ Management UI em `http://localhost:15672` (guest/guest em dev) **ou**
  `rabbitmqctl` / `rabbitmqadmin` no host do broker.
- Entendimento da causa: ler o log de erro do serviço (toda ida à DLQ é logada
  com `eventId`, `eventType`, `correlationId`, tentativas e causa) e os headers
  `x-tap-*` da mensagem.
- Serviços de domínio no ar (`order`, `payment`, `inventory`) com a topologia
  de retry já declarada.

## Headers úteis na mensagem da DLQ

| Header | Significado |
|---|---|
| `x-tap-event-id` | `eventId` do envelope (quando parseável) |
| `x-tap-event-type` | Routing key de negócio original |
| `x-tap-correlation-id` | Correlação do fluxo |
| `x-tap-origin-queue` | Fila de trabalho que esgotou as tentativas |
| `x-tap-original-routing-key` | Routing key usada na publicação original |
| `x-tap-attempt` | Tentativas já feitas antes da DLQ |
| `x-tap-dlq-reason` | `retries-exhausted` (poison via `nack` pode não ter este header; use `x-death`) |
| `x-tap-error` | Mensagem de erro truncada |
| `x-death` | Array do RabbitMQ com histórico de dead-letter (fila, motivo, contagem) |

## Inspecionar

1. Management UI → Queues → `tap-eda.dlq` → Get messages (Ack mode: **Nack
   message requeue true** para só olhar, ou **Ack** se for remover).
2. Confirme `health.dlqDepth` no GraphQL do `order` / `payment` / `inventory`
   / `realtime` (e no agregado `servicesHealth` do realtime).

## Replay (uma mensagem)

Só faça replay depois de corrigir a causa (schema, bug, env, Postgres, etc.).

### Opção A — Management UI

1. Get message da `tap-eda.dlq` com **Ack mode: Ack message** (remove da DLQ).
2. Copie o **payload** (corpo JSON do envelope).
3. Publish message no exchange `tap-eda.events` com:
   - **Routing key** = valor de `x-tap-original-routing-key` (ou
     `x-tap-event-type` / `eventType` do corpo).
   - **Payload** = corpo original intacto.
   - **Properties**: `content_type = application/json`.
   - **Não** copie `x-tap-attempt` — o replay deve começar do zero.

A mensagem cai nas filas ligadas àquela routing key (incluindo a de origem). O
handler deduplica por `eventId`: se o efeito já tinha sido commitado antes da
falha, o `ProcessedInboundEvent` faz no-op; se a tx tinha abortado, o efeito
roda de novo.

### Opção B — `rabbitmqadmin` / script

```bash
# Exemplo: mover N mensagens da DLQ de volta ao exchange principal.
# Ajuste vhost/credenciais conforme o ambiente.
rabbitmqadmin get queue=tap-eda.dlq count=1 ackmode=ack_requeue_false -f raw_json \
  | jq -c '.[] | {routing_key: (.properties.headers["x-tap-original-routing-key"] // .payload | fromjson | .eventType), payload: .payload}' \
  | while read -r row; do
      rk="$(echo "$row" | jq -r .routing_key)"
      body="$(echo "$row" | jq -r .payload)"
      rabbitmqadmin publish exchange=tap-eda.events routing_key="$rk" \
        payload="$body" properties='{"content_type":"application/json"}'
    done
```

## O que **não** fazer

- ❌ Reprocessar em loop sem inspecionar a causa (amplifica incidente).
- ❌ Publicar de volta na fila de retry (`tap-eda.retry.*`) — use o exchange
  principal com a routing key de negócio.
- ❌ Alterar o `eventId` do envelope no replay — quebra o dedupe e a
  rastreabilidade.
- ❌ Esperar que o `realtime` "corrija" estado: ele é fan-out ao vivo e não
  re-tenta (`retryPolicy: false`).

## Verificação pós-replay

1. `health.dlqDepth` diminuiu (ou zerou).
2. `eventTimeline(correlationId)` / estado do agregado mostram a transição
   esperada.
3. Nenhum novo erro recorrente nos logs do consumidor da fila de origem.

## Migração de filas (quando a topologia muda)

Argumentos de fila (`x-dead-letter-exchange`, TTL) são imutáveis. Redeclarar
com args diferentes causa `PRECONDITION_FAILED` (406).

- **Dev (compose sem volume RabbitMQ):** `bun run dev:down && bun run dev:up`.
- **Ambiente persistente:** parar consumidores →
  `rabbitmqctl delete_queue <fila-de-trabalho>` (e `tap-eda.retry.*` se os
  delays mudaram) → subir o serviço (ele redeclara a topologia).
