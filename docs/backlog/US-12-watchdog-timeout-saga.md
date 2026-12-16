# US-12 — Watchdog de timeout da saga

**Tier:** 3 (corrigir as garantias)
**Tipo:** Correção de arquitetura / confiabilidade
**Depende de:** US-07 (kernel) para o agendamento; conceitualmente pareada com US-11
**Escopo de serviço:** apenas `order` (é o orquestrador)

---

## História

> Como **cliente que criou um pedido**,
> quero **que o pedido chegue a um estado terminal mesmo quando um participante da saga nunca responde**,
> para que **eu não fique indefinidamente com um pedido em `PROCESSING` e com estoque reservado que ninguém libera**.

---

## Contexto e evidência

O agregado `Order` implementa uma máquina de estados correta, com guardas por `sagaStep` e transições explícitas (`AWAITING_RESERVE` → `AWAITING_INVENTORY_RESULT` → `AWAITING_PAYMENT` → `AWAITING_CONFIRM` → `DONE`, mais o ramo de compensação `AWAITING_RELEASE`).

O que não existe é qualquer mecanismo que faça o tempo avançar a saga. Não há job agendado, nem `@nestjs/schedule` no projeto, nem coluna de deadline. Consequência: se um evento nunca chega — porque o participante caiu, porque o consumo descartou a mensagem (US-11), ou porque um bug impediu a emissão — o pedido **fica no estado intermediário para sempre**.

O caso mais caro é o `AWAITING_PAYMENT`: o estoque já foi reservado. Sem watchdog, essa reserva nunca é liberada, e o efeito não é só um pedido travado, é estoque indisponível de forma permanente.

As duas US se complementam: a US-11 reduz drasticamente a frequência com que eventos somem; esta US garante que, quando some, o sistema converge para um estado terminal. Nenhuma das duas sozinha resolve.

---

## Escopo

### Dentro

1. Registrar, no agregado, quando o passo atual da saga começou. Avaliar se `updatedAt` é suficiente ou se é preciso `sagaStepChangedAt` dedicado (recomendado: coluna dedicada, porque `updatedAt` muda por motivos não relacionados ao passo).
2. Novo método de domínio para expiração — algo como `onSagaTimeout()` — que respeita as guardas existentes (não faz nada se já terminal) e decide a transição correta **por passo**:
   - `AWAITING_RESERVE` / `AWAITING_INVENTORY_RESULT` → `FAILED` com `failurePhase=INVENTORY`. Nada a compensar.
   - `AWAITING_PAYMENT` → **iniciar compensação**: emitir `order.inventory-release-requested` e ir para `AWAITING_RELEASE`, exatamente como no caminho de `payment.failed`.
   - `AWAITING_CONFIRM` → decisão de negócio a tomar no plano: reemitir a confirmação, ou falhar e compensar. O pagamento já foi aprovado, então falhar aqui exige estorno, que não existe no sistema hoje. **Recomendação: re-emitir o comando de confirmação com limite de tentativas** e só então escalar.
   - `AWAITING_RELEASE` → `FAILED` com `failurePhase=PAYMENT` mesmo sem o `inventory.released`, registrando que a compensação não foi confirmada.
3. Job agendado no `order` que varre pedidos não-terminais com passo mais antigo que o limite configurado e despacha o comando de timeout via `CommandBus`, respeitando `@Transactional()` como qualquer outro handler de escrita.
4. Timeout configurável por env, com default conservador (ordem de minutos, não segundos).
5. Emissão de evento de domínio para a expiração, de modo que apareça no `eventTimeline` e no `realtime` — um pedido que falhou por timeout precisa ser distinguível de um que falhou por recusa.
6. Migração Prisma para a coluna de timestamp e, se aplicável, para o motivo de falha por timeout.
7. Testes unitários no agregado para cada transição de expiração acima.

### Fora

- Estorno de pagamento. Não existe no domínio hoje; se o plano concluir que `AWAITING_CONFIRM` precisa falhar, isso vira US separada.
- Retry configurável por participante.
- Alarme externo/notificação — depende de observabilidade (US-17).

---

## Critérios de aceite

1. Um pedido parado em `AWAITING_PAYMENT` além do limite tem o estoque liberado e termina em `FAILED` com `failurePhase=PAYMENT`.
2. Um pedido parado em `AWAITING_INVENTORY_RESULT` além do limite termina em `FAILED` com `failurePhase=INVENTORY`, sem emitir compensação (não há o que liberar).
3. O watchdog é idempotente: rodar duas vezes sobre o mesmo pedido não duplica eventos nem transições, graças às guardas de `sagaStep` já existentes no agregado.
4. Um evento atrasado que chega **depois** do timeout não corrompe o estado — as guardas de terminalidade do agregado devem absorvê-lo. Cobrir com teste.
5. Pedidos em estado terminal nunca são tocados pelo watchdog.
6. A expiração aparece no `eventTimeline` com `correlationId` correto e chega ao webclient via `realtime`.
7. Com o watchdog rodando e nenhum pedido travado, a varredura não gera carga relevante nem escreve nada.
8. Teste de integração no ambiente da US-06: parar o serviço `payment`, criar um pedido, e observar o pedido convergir para `FAILED` com estoque liberado.

---

## Notas técnicas

- **Concorrência entre réplicas.** O varredor tem o mesmo problema do outbox worker (US-13): duas réplicas do `order` varrendo a mesma tabela. Usar o mesmo padrão de claim/`SKIP LOCKED` adotado na US-13, ou aceitar a duplicação apoiando-se nas guardas do agregado (critério 3). Decidir no plano e registrar.
- **Não confundir com dedupe de eventos.** O comando de timeout não vem do broker, então não passa por `ProcessedInboundEvent`. A idempotência aqui vem exclusivamente das guardas de `sagaStep`.
- **Escolha do agendador.** `@nestjs/schedule` é a opção óbvia e ainda não está no projeto; alternativa é reaproveitar o padrão de `setInterval` já usado no `OutboxWorkerService`, o que evita nova dependência e mantém consistência com o código existente. A segunda opção é provavelmente preferível — vale reusar o mesmo shape de configuração (`*_ENABLED`, `*_POLL_MS`, drain no shutdown).
- **Ordem de execução recomendada:** fazer esta US **depois** da US-11. Com o descarte silencioso ainda ativo, o watchdog vira o mecanismo principal de recuperação, e a taxa de timeouts esconde o bug real.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Timeout curto demais falhando pedidos saudáveis sob carga | Default conservador e configurável; medir latência real do fluxo no ambiente da US-06 antes de fixar |
| Corrida entre o evento real e a expiração | Critério 4 + guardas de terminalidade do agregado; ambos os caminhos passam por transação |
| `AWAITING_CONFIRM` sem caminho de compensação seguro | Explicitado no escopo 2 como decisão a tomar no plano, com recomendação de re-emitir em vez de falhar |
