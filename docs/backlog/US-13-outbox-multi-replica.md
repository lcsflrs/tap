# US-13 — Outbox worker seguro com múltiplas réplicas (claim + `SKIP LOCKED`) e prefetch no consumo

**Tier:** 3 (corrigir as garantias)
**Tipo:** Correção de arquitetura / escalabilidade
**Depende de:** US-07 (correção feita uma vez no kernel)

---

## História

> Como **operador do sistema**,
> quero **rodar mais de uma réplica de um serviço sem que a mesma mensagem seja publicada em duplicidade e sem que um consumidor acumule mensagens não confirmadas sem limite**,
> para que **a escalabilidade horizontal prometida pela arquitetura seja real**.

---

## Contexto e evidência

### Outbox worker

O worker seleciona o lote sem qualquer forma de reserva:

```ts
// repos/kernel (hoje: outbox-worker.service.ts, idêntico em order, payment e inventory)
const rows = await this.prisma.messageOutbox.findMany({
  where: { status: OutboxStatus.PENDING },
  orderBy: { createdAt: 'asc' },
  take: this.batchSize,
  select: { id: true, routingKey: true, envelope: true, attempts: true },
});
```

A única proteção contra concorrência é a flag de instância `this.processing`, que só vale **dentro de um processo**. Com duas réplicas, ambas leem o mesmo lote `PENDING` e publicam tudo em dobro.

Isso não causa incorreção de negócio — os consumidores deduplicam por `eventId` via `ProcessedInboundEvent` — mas significa que **o serviço não escala horizontalmente hoje**, que é justamente a promessa da arquitetura. Escalar réplicas multiplica tráfego no broker e trabalho de dedupe em vez de aumentar vazão.

Pontos secundários no mesmo componente:

- O loop publica **sequencialmente** (`await` por linha) num lote de até 50, com `OUTBOX_POLL_MS=1000`. A vazão fica limitada pelo RTT do broker.
- Linhas que excedem `OUTBOX_MAX_ATTEMPTS` (default 10) viram `FAILED` e **ficam paradas no banco**, sem alarme, sem ferramenta de replay e sem aparecer em nenhum health check.

### Consumo

`channel.consume` é chamado sem `prefetch`. Com o default do RabbitMQ, um consumidor lento pode receber um volume arbitrário de mensagens não confirmadas, com o custo de memória correspondente e sem distribuição justa entre réplicas.

---

## Escopo

### Dentro

1. Substituir a seleção do lote por **claim atômico**, no padrão canônico: `UPDATE ... WHERE id IN (SELECT id ... FOR UPDATE SKIP LOCKED) RETURNING ...`, marcando as linhas como reservadas por uma instância.
2. Migração Prisma nos três serviços para suportar o claim: estado intermediário no enum `OutboxStatus` e colunas de reserva (quem reservou, quando).
3. **Reaper de claims órfãos**: linhas reservadas há mais tempo que um limite configurável voltam a `PENDING`. Sem isto, o crash de uma réplica trava permanentemente as linhas que ela havia reservado.
4. Publicação **concorrente com limite** dentro do lote (paralelismo configurável), substituindo o laço estritamente sequencial.
5. Configurar `prefetch` nos canais de consumo, com valor por env e default conservador.
6. Observabilidade mínima do outbox: expor no health check a contagem de `PENDING` antigos e de `FAILED`, para que a condição hoje invisível seja detectável.
7. Documentar o procedimento de replay de linhas `FAILED`.
8. Estender o `outbox-worker.service.spec.ts` (que passa a viver no kernel após a US-07) para cobrir claim, reaper e concorrência.

### Fora

- Substituir polling por `LISTEN/NOTIFY` ou CDC. É a evolução natural para reduzir a latência de ~500ms médios, mas é otimização, não correção — e a latência atual é adequada ao fluxo.
- Ferramenta administrativa de replay com interface.
- Particionamento/sharding do outbox.

---

## Critérios de aceite

1. Com **duas instâncias** do mesmo serviço rodando simultaneamente contra o mesmo banco, cada linha do outbox é publicada **exatamente uma vez** no broker em condições normais.
2. Uma réplica morta no meio do processamento tem suas linhas reservadas devolvidas a `PENDING` pelo reaper e publicadas por outra réplica.
3. A semântica at-least-once é preservada: se a publicação ocorre e a marcação `PUBLISHED` falha, a linha é republicada no ciclo seguinte (comportamento atual, incluindo o retry inline com backoff, deve continuar valendo).
4. A ordem relativa de publicação por agregado não regride em relação ao comportamento atual.
5. `prefetch` está configurado em todos os canais de consumo e é ajustável por env.
6. O health check reporta contagem de `FAILED` e de `PENDING` mais antigos que um limite.
7. Testes cobrindo: claim concorrente (duas instâncias simuladas não pegam a mesma linha), reaper de claim órfão, e publicação concorrente dentro do lote.
8. Nenhuma regressão nos cenários já cobertos pelo spec existente do worker.

---

## Notas técnicas

- **Prisma e `FOR UPDATE SKIP LOCKED`.** O Prisma não expõe isso na API de query; será necessário `$queryRaw`. O padrão `UPDATE ... FROM (SELECT ... FOR UPDATE SKIP LOCKED) ... RETURNING` resolve seleção e reserva numa única ida ao banco e é preferível a abrir transação explícita e manter locks durante a publicação — **não segurar lock de linha enquanto se fala com o broker** é o ponto importante.
- **Migração em três serviços.** A alteração de enum e as colunas novas precisam de migração em order, payment e inventory. O código é um só (kernel), o schema não é. Considerar se vale extrair um fragmento de schema comum ou apenas replicar as três migrações — provavelmente replicar, dado que Prisma não compõe schemas bem.
- **Compatibilidade durante o deploy.** Uma réplica com código novo e outra com código antigo convivendo é o cenário perigoso: a antiga ignora o estado de claim e republica. Em dev não importa; documentar como restrição de deploy no ADR (US-09).
- **Paralelismo e ordenação.** Publicar concorrentemente dentro do lote pode reordenar mensagens do mesmo agregado. Como a arquitetura já não garante ordenação entre routing keys distintas (ADR-005) e os consumidores são idempotentes com guardas de estado no agregado, o risco é baixo — mas o critério 4 exige que isto seja verificado conscientemente, não assumido. Se houver dúvida, paralelizar apenas entre agregados distintos.
- **Relação com a US-12:** o varredor do watchdog tem exatamente o mesmo problema de concorrência entre réplicas. Vale reutilizar aqui o mesmo padrão de claim, ou explicitamente delegar a idempotência às guardas do agregado.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Claim mal implementado causar starvation ou linhas presas | Reaper (escopo 3) + observabilidade de `PENDING` antigos (escopo 6) |
| Paralelismo introduzir reordenação relevante | Critério 4; opção de paralelizar só entre agregados distintos |
| Migração de enum quebrar linhas em trânsito | Rodar com o worker parado (`OUTBOX_WORKER_ENABLED=false`), que é um flag já existente |
| Lock segurado durante I/O com o broker | Padrão de claim explicitamente escolhido para evitar isso; revisar no code review |
