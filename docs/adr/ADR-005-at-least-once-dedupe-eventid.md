# ADR-005 — Entrega at-least-once com dedupe por `eventId`

**Status:** Aceito

## Contexto

O sistema usa RabbitMQ com exchange topic `tap-eda.events`. Mensageria assíncrona não garante entrega exatamente uma vez nem ordenação global entre routing keys diferentes. Handlers precisam de estratégia explícita de entrega e idempotência.

## Decisão

**Publicação:** Transactional Outbox — handler grava no event store e na `MessageOutbox` na mesma transação Prisma; `OutboxWorkerService` é o único que publica no broker.

**Consumo:** at-least-once do broker + dedupe por `eventId` via tabela `ProcessedInboundEvent`, gravada na **mesma transação** do handler de domínio. O kernel implementa a cadeia de retry com backoff e DLQ terminal (`tap-eda.dlq`): erro transitório republica numa fila de retry por nível e volta à fila de origem; poison (`PoisonMessageError` / JSON inválido) vai direto para a DLQ. Isso torna a garantia at-least-once verdadeira também na última milha — antes, `nack(requeue=false)` sem DLX descartava o evento.

O `eventId` é reutilizado em todo o caminho: `DomainEvent` → event store → `MessageOutbox.envelope.eventId` → mensagem no broker → header `x-tap-event-id` na republicação/DLQ.

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|-------------|------------------------|
| Publicar direto no RabbitMQ no handler | Perde atomicidade com persistência; evento pode ser publicado sem commit ou commit sem publicação |
| Exactly-once no broker | RabbitMQ não oferece; exigiria broker diferente ou protocolo mais complexo |
| Dedupe por `(correlationId, eventType)` | Colisão possível; `eventId` é UUID único por evento |
| Sem dedupe (confiar no broker) | Redelivery após falha do consumer causa efeitos duplicados |
| Retry via re-publicação no exchange principal | Redistribuiria o evento para todas as filas da routing key (ex.: `realtime` re-exibiria); a volta usa a default exchange com routing key = nome da fila de origem |

## Consequências

- **Positivas:** modelo didático claro; idempotência verificável (M5 do playbook E2E); alinhado com práticas de EDA em produção; falhas transitórias de DB/rede não apagam eventos de negócio; DLQ observável via `health.dlqDepth`.
- **Negativas:** consumidores **precisam** implementar dedupe (ainda mais crítico com retry); ordenação **não** é garantida entre routing keys distintas; `realtime` não deduplica nem re-tenta (fan-out ao vivo; responsabilidade do cliente); filas existentes precisam ser recriadas ao mudar args (`PRECONDITION_FAILED`).
- **Gatilho de revisão:** se o timeout do watchdog (US-12) for menor que o orçamento total de retry; se idempotência determinística no pagamento (US-20) alterar a interação com redelivery.
