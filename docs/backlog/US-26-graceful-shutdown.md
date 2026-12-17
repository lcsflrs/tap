# US-26 — Graceful shutdown em todos os serviços

**Tier:** 3 (corrigir as garantias)
**Tipo:** Correção de confiabilidade
**Depende de:** nada
**Relacionada:** US-13 (outbox), US-25

---

## História

> Como **operador do sistema**,
> quero **que um deploy ou restart encerre cada serviço sem interromper mensagens em voo**,
> para que **não haja publicação duplicada, mensagens sem ack e conexões penduradas a cada release**.

---

## Contexto e evidência

- Nenhum `main.ts` chama `app.enableShutdownHooks()` (grep em `repos/*/src` sem ocorrências). No Nest, sem isso os hooks `onModuleDestroy` e `beforeApplicationShutdown` **não rodam em SIGTERM/SIGINT**: o processo é encerrado pelo runtime.
- Há código escrito para esse momento e que nunca executa em sinal: o drain do `OutboxWorkerService` (`OUTBOX_SHUTDOWN_DRAIN_MS`), o `RabbitmqService.onModuleDestroy` (fecha canais e conexão) e o `PrismaService.onModuleDestroy` (`$disconnect`).
- Efeito: mensagens consumidas e não confirmadas voltam ao broker e são reentregues (dedupe segura o efeito, mas gera retries e ruído); linhas do outbox publicadas e não marcadas `PUBLISHED` são republicadas; transações Prisma em curso são cortadas.
- O consumo continua ativo durante o drain: o `onModuleDestroy` do RabbitMQ fecha canais só no fim, então novos deliveries chegam enquanto o serviço tenta parar.

---

## Escopo

### Dentro

1. `enableShutdownHooks()` em todos os `main.ts` (`order`, `payment`, `inventory`, `auth`, `partner`, `realtime`, `api-gateway`).
2. Ordem de desligamento explícita: parar de consumir (cancelar o consumer tag) → esperar handlers em voo → drenar o outbox → fechar canais e conexão do RabbitMQ → fechar Prisma. Hoje a ordem depende da ordem de destruição dos módulos.
3. Timeout total de shutdown configurável.
4. Parar também o gRPC server (`app.close()` cobre o microservice conectado) e os timers (`HealthPollerService`).
5. Health reportando "draining" quando em shutdown, para balanceadores.

### Fora

- Orquestração de deploy (Kubernetes, probes).

---

## Critérios de aceite

1. Enviar SIGTERM ao processo executa os hooks (log de cada fase).
2. Com mensagens em processamento, o serviço só encerra após o ack/nack delas, ou ao estourar o timeout (log de aviso).
3. Nenhuma mensagem nova é entregue após o início do shutdown.
4. O outbox drena as linhas em voo antes de fechar; reiniciar o serviço em carga não gera republicações de linhas já confirmadas.
5. Teste do `RabbitmqService` cobrindo `cancel` + espera de handlers pendentes.
6. No Windows de desenvolvimento, documentar que `bun`/`nest start --watch` pode não entregar SIGTERM; validar em Linux/CI.

---

## Notas técnicas

- `RabbitmqService.subscribe` guarda só o `ChannelWrapper`; guardar também o `consumerTag` e contar handlers em voo (um contador simples basta).
- `ChannelWrapper.close()` já espera as publicações pendentes; confirmar a semântica para consumo.
- A `dispatchPending` do outbox já respeita `stopping`; só precisa de o hook disparar.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Shutdown pendurado por handler lento | Timeout total e log do que ficou em voo |
| Hook disparando duas vezes | Guard idempotente no serviço de shutdown |
