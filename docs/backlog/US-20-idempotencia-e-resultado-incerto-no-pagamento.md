# US-20 — Idempotência determinística e resultado incerto no pagamento

**Tier:** 3 / 4 (endurecimento do participante payment)
**Tipo:** Correção de domínio / confiabilidade
**Depende de:** US-11 (retry no consumo já reentrega `order.payment-requested`)
**Relacionada:** US-11 (adiada desta US de propósito), US-12 (watchdog)

---

## História

> Como **operador do sistema de pagamentos**,
> quero **que uma reentrega de `order.payment-requested` nunca dispare uma
> segunda cobrança e que um timeout após enviar a requisição ao gateway seja
> tratado como resultado incerto (não como falha confirmada)**,
> para que **retry do consumidor e falhas de rede não criem cobranças
> duplicadas nem classificações erradas de falha**.

---

## Contexto e evidência

Hoje o `ApprovePaymentHandler` (`repos/payment`):

1. Decide aprovação com `Math.random() < 0.8` — não determinístico entre retries.
2. Gera `paymentId = randomUUID()` a cada tentativa bem-sucedida de criar.
3. Não há PSP real: nenhum `authorize` / `getStatus`, nenhum `idempotencyKey`.
4. A idempotência existente cobre só o caminho feliz de reentrega **após**
   commit (`ProcessedInboundEvent` + `@unique` em `Payment.orderId`). Se a
   falha ocorrer **depois** de chamar um gateway futuro e **antes** do commit,
   um retry cego reautorizaria.

Com US-11, o consumer de payment usa política `fast` e reentrega de fato. Sem
esta US, o retry é seguro só porque o "gateway" é `Math.random()` in-process.

---

## Escopo

### Dentro

1. **`paymentId` determinístico** a partir do `inboundEventId` (ou chave de
   idempotência derivada), para que retries produzam o mesmo agregado.
2. **Decisão aprovado/negado determinística** no simulador atual (substituir
   `Math.random()` por hash/seed da chave), mantendo ~80% de aprovação se
   desejado, mas estável por `eventId`.
3. **Porta `PaymentGateway`** no domínio com `authorize(idempotencyKey, ...)` e
   `getStatus(idempotencyKey)`.
4. **Adapter fake** com latência / timeout / falha injetáveis por env, para
   testes e demos.
5. **Verify-before-act:** o handler consulta `getStatus` antes de re-autorizar.
6. **`IndeterminateOutcomeError`** (kernel ou payment): timeout / resposta
   ambígua **não** entra na cadeia de retry cega — vai para DLQ (ou fila de
   investigação) com log de alerta, para um operador/reconciliador decidir.
   Falha confirmada pelo gateway continua emitindo `payment.failed`.

### Fora

- Integração com PSP real (Stripe, etc.).
- UI de administração / reconciliador automático.
- Mudança na política de retry `fast` da US-11.

---

## Critérios de aceite

1. Duas entregas do mesmo `order.payment-requested` (mesmo `eventId`) resultam
   em no máximo um `Payment` e no máximo um fato `payment.approved` |
   `payment.failed` publicado.
2. Com o simulador, a decisão aprovado/negado é idêntica para o mesmo
   `inboundEventId` em N execuções.
3. Timeout injetado no adapter fake após "envio" produz `IndeterminateOutcomeError`
   (ou equivalente) e a mensagem **não** é re-tentada como se nada tivesse
   sido enviado.
4. `getStatus` retornando estado terminal conhecido faz o handler convergir
   sem nova autorização.
5. Testes unitários/integração cobrem: reentrega pós-commit, reentrega com
   timeout simulado, falha confirmada vs incerto.

---

## Notas técnicas

- A chave de idempotência pode ser o próprio `inboundEventId` (já UUID único
  por evento de saga) ou um UUID v5 namespaced — documentar a escolha.
- `IndeterminateOutcomeError` deve ser distinto de `PoisonMessageError`: poison
  nunca muda; resultado incerto exige investigação, não re-autorização cega.
- Avaliar se o erro incerto deve ter uma fila/DLQ dedicada ou reutilizar
  `tap-eda.dlq` com `x-tap-dlq-reason: indeterminate`.
