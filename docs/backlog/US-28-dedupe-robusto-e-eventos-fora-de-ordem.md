# US-28 — Dedupe sem depender de erro na transação e visibilidade de eventos fora de ordem

**Tier:** 3 (corrigir as garantias)
**Tipo:** Correção de robustez
**Depende de:** nada (mudança no kernel e nos handlers de saga)
**Relacionada:** US-11, US-12

---

## História

> Como **mantenedor**,
> quero **que o dedupe de eventos e o descarte de transições inválidas sejam explícitos e observáveis**,
> para que **um refactor inocente não quebre a idempotência e eventos perdidos na saga não passem em silêncio**.

---

## Contexto e evidência

### 1. Dedupe por violação de unique dentro da transação

`PrismaProcessedInboundEventRepository.tryMarkProcessed` faz `create` e captura o `P2002` como "já processado". Isso roda **dentro** da transação do handler `@Transactional`. No Postgres, uma violação de unique aborta a transação (`25P02`): qualquer comando seguinte falha até o `ROLLBACK`.

Hoje funciona porque os handlers retornam logo depois do `false`, e o `COMMIT` de uma transação abortada vira rollback silencioso. É um acoplamento implícito: adicionar qualquer leitura ou escrita depois de `skipDuplicateInbound` (ou, em `payment` e `inventory`, depois do `tryMarkProcessed`, que lê `findByOrderId` **depois** do `false`) passa a falhar com erro opaco. No `payment` e no `inventory` isso já acontece: o ramo duplicado chama `findByOrderId` depois do `P2002`. **Hipótese a confirmar com teste em Postgres real:** essa leitura falha com `25P02`, a reentrega vira erro transitório, esgota o retry e termina na DLQ, em vez de devolver o resultado existente. Nenhum teste atual cobre esse caminho com banco de verdade.

### 2. Eventos fora de ordem somem sem rastro

Os métodos do agregado `Order` (`onInventoryReserved`, `onPaymentApproved`, …) fazem `return` silencioso quando o passo atual não é o esperado ou o pedido é terminal. O handler então chama `update` (que incrementa `version`), `publishFrom` (sem eventos) e retorna. O `eventId` já foi marcado como processado, a mensagem é confirmada e **não há log nem métrica**. Isso é correto para eventos tardios legítimos, mas esconde bugs e perdas da saga (por exemplo, `inventory.reserved` chegando com o pedido em `AWAITING_RESERVE`).

---

## Escopo

### Dentro

1. Trocar a escrita "tentar e capturar P2002" por `INSERT ... ON CONFLICT DO NOTHING` (via `createMany({ skipDuplicates: true })` ou SQL cru) retornando se inseriu. Não aborta a transação, e o ramo duplicado pode ler normalmente.
2. Manter o contrato da porta (`tryMarkProcessed(eventId, eventType): Promise<boolean>`), de forma que os handlers não mudem.
3. Os métodos de transição do agregado devolvem um resultado (aplicado / ignorado + motivo) em vez de `void`; o handler registra log estruturado (`warn`) quando ignorar por passo inesperado, com `orderId`, `sagaStep`, `eventType`, `correlationId`.
4. Não gravar `update`/`version` quando nada mudou.
5. Contador de transições ignoradas por tipo (alimenta a US-17).

### Fora

- Mudar a semântica das transições (continuam tolerantes a eventos tardios).
- Reordenação de eventos.

---

## Critérios de aceite

1. Teste de integração: processar o mesmo `eventId` duas vezes na mesma transação-pai/ramo seguido de uma leitura **não** falha.
2. Os handlers do `payment` e do `inventory` retornam o resultado existente no ramo duplicado (primeiro escrever o teste que reproduz a falha atual, se ela se confirmar).
3. Um `inventory.reserved` com o pedido em `AWAITING_PAYMENT` gera um log `warn` identificável e não incrementa `version`.
4. Eventos para um pedido `DONE` geram log em nível `info`/`debug` (tardio esperado), distinguível do inesperado.
5. Testes do agregado (`order.aggregate.spec.ts`) atualizados para o novo retorno.

---

## Notas técnicas

- `createMany({ skipDuplicates: true })` retorna `{ count }`; `count === 1` indica inserção. Confirmar o suporte com o `@prisma/adapter-pg` na versão em uso.
- A mudança é no kernel (uma vez) e se propaga aos serviços pelo build do workspace.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Mudança sutil na semântica de concorrência do dedupe | Teste de duas transações concorrentes com o mesmo `eventId` em Postgres real |
| Ruído de logs em carga | Nível por motivo e amostragem se necessário |
