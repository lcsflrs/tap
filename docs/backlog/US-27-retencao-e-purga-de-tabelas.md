# US-27 — Retenção e purga das tabelas de infraestrutura

**Tier:** 3 (corrigir as garantias)
**Tipo:** Correção de escalabilidade / operação
**Depende de:** US-13 (claim com `SKIP LOCKED`, para reusar o padrão do job)
**Relacionada:** US-23 (`EmailOtp`)

---

## História

> Como **operador do sistema**,
> quero **que as tabelas de outbox, de dedupe e de eventos tenham política de retenção**,
> para que **o banco não cresça sem limite nem degrade as consultas do próprio outbox e dos consumidores**.

---

## Contexto e evidência

Busca por `deleteMany`, `purge`, `retention` e `cleanup` em `repos/*/src` não encontrou nenhuma limpeza. Crescem indefinidamente, por serviço:

| Tabela | Cresce por | Impacto |
|---|---|---|
| `MessageOutbox` (`PUBLISHED`) | todo evento publicado | índice `(status, createdAt)` e polling a cada 1s ficam mais caros |
| `*DomainEvent` (event store) | todo evento | usado também por `eventTimeline` |
| `ProcessedInboundEvent` | todo evento consumido | PK por `eventId`; o `@@index([processedAt])` existe, mas nada usa para apagar |
| `EmailOtp` (auth) | todo pedido de código | `@@index([email, createdAt])` |
| `MessageOutbox` (`FAILED`) | publicações esgotadas | ficam parados sem alarme |

O dedupe é a única tabela cuja purga tem risco semântico: apagar um `eventId` cedo demais permite que uma reentrega tardia seja reprocessada.

---

## Escopo

### Dentro

1. Job de retenção no kernel (mesmo shape do `OutboxWorkerService`: `*_ENABLED`, `*_POLL_MS`, lotes limitados, drain no shutdown):
   - `MessageOutbox` `PUBLISHED` mais antigo que N dias;
   - `ProcessedInboundEvent` mais antigo que a **janela máxima de reentrega** (retry + DLQ + replay manual), com folga;
   - `EmailOtp` expirado ou consumido há mais de N dias (job no `auth`).
2. Exclusão em lotes, sem lock longo, com `LIMIT`.
3. Política do event store: decidir entre manter (fonte de auditoria), arquivar ou particionar por data. Registrar em ADR.
4. `FAILED` do outbox **não** é purgado: vira métrica e alerta (ligado à US-17) e ganha um comando de reprocessamento controlado.
5. Configuração por env, com defaults conservadores.

### Fora

- Arquivamento em armazenamento frio.
- Particionamento de tabelas (avaliar se o volume justificar).

---

## Critérios de aceite

1. Linhas `PUBLISHED` mais antigas que o limite somem; as recentes e as `PENDING` ficam intactas.
2. `ProcessedInboundEvent` só é apagado além da janela configurada; teste cobrindo reentrega dentro da janela (continua deduplicada).
3. Um lote grande não segura transação longa nem bloqueia o worker do outbox.
4. Com o job desligado por env, nada é apagado.
5. `FAILED` nunca é apagado automaticamente, e há log/metric com a contagem.
6. Teste de integração no ambiente da US-06 com um volume sintético.

---

## Notas técnicas

- **Janela do dedupe.** Deve ser maior que o maior tempo possível entre a primeira entrega e uma reentrega: soma dos delays de retry (5s+30s+5min por padrão) mais o tempo até um replay humano da DLQ. Um default de 7 dias é razoável; documentar a relação.
- **`eventTimeline` depende do event store do `order`.** Se o store for purgado, a timeline de pedidos antigos some; decidir junto.
- Reaproveitar o claim da US-13 para duas réplicas não apagarem o mesmo lote.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Purga do dedupe antes de uma reentrega tardia → efeito duplicado | Janela com folga e teste explícito |
| Job pesado competindo com o tráfego | Lote pequeno, intervalo longo, horário configurável |
