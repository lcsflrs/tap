# Backlog técnico — índice

User stories derivadas da revisão de arquitetura e do harness do monorepo. A numeração segue o ranking de priorização e é estável: `US-07` é sempre o kernel compartilhado, independentemente da ordem em que o trabalho for executado.

Cada US é autocontida e escrita para ser entregue a um agente como entrada para um plano de execução. Formato: contexto com evidência do repositório, escopo dentro/fora, critérios de aceite verificáveis, notas técnicas com decisões em aberto, e riscos.

---

## Tier 0 — Desbloqueio

Itens pequenos o bastante para dispensar US formal. Recomendado entregar como um lote único.

| # | Item | Status |
|---|---|---|
| US-01 | Remover a instrumentação de debug do `PrismaService` do `order` (`fetch` para `127.0.0.1:7729` no `onModuleInit`, com dois `$queryRaw` no catálogo do Postgres) | Concluída: o `PrismaService` do `order` foi substituído pelo do `@tap/kernel`, que não tem o código de debug |
| US-02 | Corrigir metadados de pacote: `repos/order/package.json` com `"name": "api-gateway"`; `start:prod` apontando para `dist/src/@core/main.js` quando o build emite `dist/@core/main.js` (order e api-gateway) | Concluída: o `name` do `order` está correto. `order` e `payment` compilam também `generated/` (Prisma Client), então o build emite `dist/src/@core/main.js`, para onde o `start:prod` deles aponta (com `rootDir` fixado no `tsconfig.build.json`). `api-gateway` e `realtime` emitem `dist/@core/main.js`. Validado à mão até o bootstrap do Nest; o CI não roda o `start:prod` |
| US-03 | Fazer `bun run test` passar nos 5 serviços Nest: `--passWithNoTests` onde não há testes, remover os `test:e2e` que apontam para `test/jest-e2e.json` inexistente, e resolver o import de `bun` em `repos/inventory/src/domain/@shared/id.ts` que quebra a suíte sob Jest | Concluída: os serviços rodam `bun test --pass-with-no-tests`, não há mais `test:e2e` e `bun run test` passa na raiz |

---

## Tier 1 — O loop de feedback

| # | US | Resumo |
|---|---|---|
| US-04 | [Workspace único](./US-04-workspace-unico.md) | Bun workspaces na raiz, um lockfile, scripts agregadores. Elimina os `pnpm-lock.yaml` duplicados e destrava o consumo de pacotes internos por nome |
| US-05 | [Pipeline de CI](./US-05-pipeline-ci.md) | GitHub Actions com install/lint/typecheck/build/test. O único mecanismo que dá feedback automático a um agente sobre violação do padrão |
| US-06 | [Ambiente local reprodutível](./US-06-ambiente-local-reprodutivel.md) | Compose com Postgres e RabbitMQ, migrations coordenadas, `.env.example` completos. Sem isto, um agente não consegue verificar o que escreveu |

## Tier 2 — Fonte única de verdade

| # | US | Resumo |
|---|---|---|
| US-07 | [Kernel compartilhado](./US-07-kernel-compartilhado.md) | Extrair `@tap/kernel` com os 18 arquivos hoje byte-idênticos nos três serviços, mais os 4 que já divergiram |
| US-08 | [Contracts com codegen](./US-08-contracts-codegen.md) | Gerar os tipos gRPC a partir do `.proto` e declarar `@tap/contracts` como dependência real, eliminando as três cópias manuais |
| US-09 | [Docs reconciliados e ADRs](./US-09-docs-reconciliados-adrs.md) | Corrigir as afirmações falsas em `AGENTS.md`/`README.md` e registrar seis ADRs, incluindo a natureza temporária do schema-por-serviço |
| US-10 | [Regras do agente pós-kernel](./US-10-regras-do-agente-pos-kernel.md) | Reescrever regras e receitas para "importe o kernel" em vez de "copie do order" |
| US-31 | [Reconciliar docs, compose e backlog](./US-31-reconciliar-docs-e-compose.md) | Corrigir `servicos-e-eventos.md` (partner), o `migrate` do compose (auth/partner), ruído CRLF em `contracts` e adicionar status por US neste índice |

## Tier 3 — Corrigir as garantias

| # | US | Resumo |
|---|---|---|
| US-11 | [DLQ e retry no consumo](./US-11-dlq-e-retry-no-consumo.md) | Substituir o `nack(msg, false, false)` que descarta eventos permanentemente por cadeia de retry com backoff e dead-letter queue |
| US-12 | [Watchdog de timeout da saga](./US-12-watchdog-timeout-saga.md) | Garantir que um pedido converge para estado terminal mesmo quando um participante nunca responde, liberando o estoque reservado |
| US-13 | [Outbox multi-réplica](./US-13-outbox-multi-replica.md) | Claim com `SKIP LOCKED` + reaper + prefetch no consumo. Torna real a escalabilidade horizontal que a arquitetura promete |
| US-20 | [Idempotência e resultado incerto no pagamento](./US-20-idempotencia-e-resultado-incerto-no-pagamento.md) | `paymentId`/decisão determinísticos, porta `PaymentGateway` com verify-before-act, e `IndeterminateOutcomeError` para timeout pós-envio (adiado da US-11) |

Complementos do Tier 3, derivados da revisão de arquitetura de dez/2026:

| # | US | Resumo |
|---|---|---|
| US-25 | [Publicação durável e roteável](./US-25-publicacao-duravel-e-roteavel.md) | `persistent: true` e `mandatory` no publish; hoje a mensagem some em restart do broker ou quando não há fila ligada, e o outbox marca `PUBLISHED` |
| US-26 | [Graceful shutdown](./US-26-graceful-shutdown.md) | `enableShutdownHooks` em todos os serviços; hoje o drain do outbox e o fechamento do broker nunca rodam em SIGTERM |
| US-27 | [Retenção e purga](./US-27-retencao-e-purga-de-tabelas.md) | Outbox `PUBLISHED`, dedupe, event store e OTP crescem sem limite |
| US-28 | [Dedupe robusto e eventos fora de ordem](./US-28-dedupe-robusto-e-eventos-fora-de-ordem.md) | `ON CONFLICT DO NOTHING` em vez de capturar `P2002` na transação; log e métrica de transições ignoradas na saga |

## Tier S — Segurança pré-lançamento

Achados da revisão de dez/2026. Nenhum bloqueia o ambiente de desenvolvimento, todos bloqueiam um lançamento. A US-19 (Tier 4) continua dona de rate limiting e do PubSub externo.

| # | US | Resumo |
|---|---|---|
| US-21 | [Auth e autorização no gateway](./US-21-autenticacao-e-autorizacao-no-gateway.md) | `createOrder`, `orderById` e `eventTimeline` sem guard; `customerId` vem do cliente |
| US-22 | [Preço e catálogo autoritativos](./US-22-preco-e-catalogo-autoritativos.md) | O total do pedido usa o preço enviado pelo cliente |
| US-23 | [Segredos, OTP e Google no auth](./US-23-segredos-otp-e-google-no-auth.md) | Fallbacks de segredo, OTP fixo fora de produção, e-mail nunca enviado, Google sem checagem de audience |
| US-24 | [Auth no realtime](./US-24-autenticacao-no-realtime.md) | Subscription sem autenticação entrega todos os eventos a qualquer conexão |

## Tier 5 — Produto

| # | US | Resumo |
|---|---|---|
| US-29 | [Estoque real no inventory](./US-29-estoque-real-no-inventory.md) | Trocar o `Math.random()` por saldo, reserva atômica e ajuste de estoque |
| US-30 | [Webclient no fluxo EDA](./US-30-webclient-no-fluxo-eda.md) | O checkout real usa um backend legado; a saga só roda na página de laboratório |

## Tier 4 — Endurecimento (ainda sem US detalhada)

| # | Item |
|---|---|
| US-14 | `strict: true` no TypeScript dos backends (hoje `strictNullChecks: false`, `noImplicitAny: false`) |
| US-15 | Validação de env com schema no bootstrap, substituindo `process.env.X ?? default` |
| US-16 | Testes de integração com testcontainers, começando pela saga ponta a ponta, e thresholds de cobertura |
| US-17 | Observabilidade: popular `metadata.traceId` (hoje existe no tipo e nunca é preenchido), propagação OpenTelemetry e logging estruturado |
| US-18 | Git hooks (lint-staged, commitlint) — conveniência de latência, depois que o CI for o gate |
| US-19 | Para o lançamento: auth e rate limiting no `api-gateway`, PubSub externo no `realtime`, separação física dos bancos por serviço |

---

## Grafo de dependências

```
Tier 0 (US-01, US-02, US-03)
   └─> US-04 (workspace)
         ├─> US-05 (CI)
         ├─> US-07 (kernel) ──┐
         └─> US-08 (contracts)┤
                              ├─> US-09 (docs/ADRs) ──> US-10 (regras)
US-06 (compose) ──────────────┤
                              └─> US-11 (DLQ) ──> US-12 (watchdog)
                              │                 └─> US-20 (idempotência payment)
                              └─> US-13 (outbox multi-réplica)
```

Dependências das US de dez/2026:

```
US-21 (auth gateway) ──┬─> US-22 (preço/catálogo) ──┬─> US-29 (estoque)
                       │                            └─> US-30 (webclient no EDA)
                       └─> US-24 (auth realtime) <── US-23 (segredos/JWT)
US-25, US-26, US-28 ── independentes, todas mexem no kernel: entregar em sequência
US-27 ──> usa o claim da US-13
US-31 ── independente
```

Observações sobre a ordem:

- **Tier S antes de qualquer exposição pública**, em especial US-21 e US-23.
- **US-25, US-26 e US-28 tocam o `RabbitmqService` e o dedupe do kernel**; fazê-las em sequência evita conflitos.

- **US-06 é independente** e pode ser feita em paralelo com US-04/US-05. Ela é pré-requisito prático de US-07, US-11, US-12 e US-13, porque todas exigem verificação ponta a ponta.
- **US-07 antes de US-11/US-12/US-13** é deliberado: as três corrigem código que hoje vive em três cópias idênticas. Fazê-las antes custa 3x e cria mais oportunidade de drift.
- **US-11 antes de US-12**: com o descarte silencioso ainda ativo, o watchdog vira o mecanismo principal de recuperação e mascara o bug real.
- **US-20 depois de US-11**: o retry do consumer de payment só exige idempotência/resultado incerto quando a reentrega é real; a US-11 entregou a política `fast` e deixou o restante aqui.
- **US-07 e US-08 na mesma janela** evita mover os mesmos imports duas vezes.

## Como delegar

Entregar o arquivo da US ao agente e pedir um plano de execução. As seções "Notas técnicas" contêm decisões deliberadamente em aberto (marcadas como "decidir no plano") — são os pontos onde a escolha depende de investigação que o executor deve fazer, não de preferência arbitrária.

Os únicos itens que realmente exigem plano escrito antes da execução são **US-07** e **US-08**, por tocarem todos os repositórios e serem sensíveis à ordem.
