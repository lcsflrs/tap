# US-11 — DLQ e retry no consumo de eventos

**Tier:** 3 (corrigir as garantias)
**Tipo:** Correção de arquitetura / confiabilidade
**Depende de:** US-07 (para que a correção seja feita uma vez, no kernel, e não três)
**Relacionada:** US-12 (as duas juntas fecham o buraco; separadas, cada uma cobre metade)

---

## História

> Como **operador do sistema**,
> quero **que um evento cujo processamento falhou seja re-tentado com backoff e, esgotadas as tentativas, preservado numa dead-letter queue**,
> para que **nenhuma falha transitória de banco, rede ou concorrência resulte em perda silenciosa de um evento de negócio**.

---

## Contexto e evidência

Esta é a pior falha funcional do sistema. O consumo descarta permanentemente qualquer mensagem cujo handler lance exceção:

```ts
// repos/order/src/infrastructure/rabbitmq/rabbitmq.service.ts (idêntico em payment e inventory)
await channel.consume(queue, async (msg) => {
  if (!msg) return;
  try {
    const content = JSON.parse(msg.content.toString());
    await handler(content, msg.fields.routingKey);
    channel.ack(msg);
  } catch (err) {
    this.logger.error(`Error processing message from ${queue}`, (err as Error).stack);
    channel.nack(msg, false, false);   // ← requeue=false, sem DLX: descarte permanente
  }
});
```

Consequências:

- Um deadlock do Postgres, um timeout, um `NotFoundException` transitório ou um erro de serialização **apagam o evento**.
- Combinado com a ausência de watchdog (US-12), um pedido fica em `PROCESSING` para sempre, sem alarme e sem trilha além de uma linha de log.
- Envelope inválido é tratado de forma diferente e também problemática: o consumer fino faz `parseDomainEventEnvelope`, descarta e retorna normalmente — a mensagem é **acked** em silêncio, sem cópia para inspeção.
- Não há `prefetch` configurado (tratado na US-13), então o canal pode acumular mensagens não confirmadas indefinidamente.

O investimento em durabilidade do lado da publicação (outbox transacional, confirm do broker, retry inline no `markPublished`) não tem contrapartida no lado do consumo. A garantia at-least-once quebra na última milha.

---

## Escopo

### Dentro

1. Declarar, no kernel, a topologia de retry e dead-letter:
   - filas de trabalho com `x-dead-letter-exchange` apontando para um exchange de retry;
   - fila(s) de retry com TTL escalonado que devolvem a mensagem ao exchange principal preservando a routing key original;
   - exchange e fila **DLQ terminal**, durável, sem TTL, para inspeção manual.
2. Contagem de tentativas por mensagem (via header `x-death` ou header próprio), com limite configurável.
3. Distinguir dois modos de falha:
   - **Erro transitório** (exceção no handler) → entra na cadeia de retry; esgotado o limite, vai para a DLQ.
   - **Poison / envelope inválido** (falha de `JSON.parse` ou de `parseDomainEventEnvelope`) → vai **direto** para a DLQ, sem retry. Re-tentar uma mensagem malformada nunca vai funcionar.
4. Logar em nível de erro toda ida para DLQ, com `eventId`, `eventType`, `correlationId`, contagem de tentativas e a causa.
5. Expor a profundidade da DLQ no health check, para que a condição seja observável sem abrir o management do RabbitMQ.
6. Documentar o procedimento de replay a partir da DLQ (mesmo que manual nesta versão).
7. Parametrizar por env: número de tentativas e escalonamento de TTL, com defaults sensatos.

### Fora

- Retry automático a partir da DLQ. DLQ terminal é intencional: reprocessar automaticamente o que já falhou N vezes costuma amplificar o incidente.
- Interface de administração para replay.
- Correção do descarte no lado do **outbox** (linhas `FAILED` após `OUTBOX_MAX_ATTEMPTS`), que é caminho de publicação e fica na US-13.

---

## Critérios de aceite

1. Um handler que lança exceção transitória faz a mensagem ser re-tentada conforme o escalonamento configurado, e o evento é processado com sucesso quando a causa desaparece.
2. Esgotadas as tentativas, a mensagem está na DLQ com o payload íntegro e headers que permitem identificar `eventId`, fila de origem e número de tentativas.
3. Uma mensagem com JSON inválido vai direto para a DLQ, sem ocupar a cadeia de retry.
4. Uma mensagem com JSON válido mas envelope fora do contrato (`parseDomainEventEnvelope` retorna `null`) vai direto para a DLQ.
5. **Nenhum caminho de código faz `nack` com `requeue=false` sem dead-letter configurado.** Verificável por inspeção.
6. O retry não quebra a idempotência: uma mensagem re-tentada após sucesso parcial não duplica efeito, graças ao `ProcessedInboundEvent` na mesma transação do handler.
7. Teste de integração (ambiente da US-06) que derruba o Postgres no meio do processamento de `payment.approved`, restaura, e demonstra que o pedido chega a `COMPLETED`.
8. As três filas de trabalho de cada serviço passam a ter DLX declarado; a mudança é aplicada sem perda das filas existentes.

---

## Notas técnicas

- **Preservação da routing key.** O padrão de dead-letter do RabbitMQ preserva a routing key original quando a mensagem expira numa fila de retry cujo DLX é o exchange principal. Validar isso explicitamente — é o ponto onde implementações desse padrão costumam errar e criar loop infinito.
- **Contagem de tentativas.** O header `x-death` do RabbitMQ acumula automaticamente, mas o formato é aninhado e varia com a topologia. Um header próprio, incrementado pelo consumidor ao republicar, é mais previsível e mais fácil de testar. Decidir no plano.
- **Escalonamento.** TTLs distintos exigem uma fila de retry por nível (ex.: 5s / 30s / 5min), porque o TTL é propriedade da fila. Alternativa com plugin `rabbitmq_delayed_message_exchange` é mais simples, mas adiciona dependência de plugin ao Compose da US-06.
- **Migração de filas existentes.** Argumentos de fila (`x-dead-letter-exchange`) são imutáveis após a criação: declarar com argumentos diferentes numa fila existente causa `PRECONDITION_FAILED` e derruba o canal. O plano precisa tratar isso — em dev, recriar as filas; documentar o procedimento para quando houver ambiente persistente.
- **Alinhamento com o ADR-005** (US-09): esta US não muda a semântica at-least-once, ela a torna verdadeira. Vale atualizar o ADR ao concluir.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Loop infinito entre exchange principal e retry | Critério 1 + limite de tentativas verificado em teste; validar preservação de routing key cedo |
| `PRECONDITION_FAILED` ao redeclarar filas | Procedimento de recriação documentado; em dev, `dev:down -v` resolve |
| Retry mascarar bug determinístico | Log de erro em toda ida para DLQ (escopo 4) e profundidade exposta no health (escopo 5) |
