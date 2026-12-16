# Backlog técnico — índice

User stories derivadas da revisão de arquitetura e do harness do monorepo. A numeração segue o ranking de priorização e é estável: `US-07` é sempre o kernel compartilhado, independentemente da ordem em que o trabalho for executado.

Cada US é autocontida e escrita para ser entregue a um agente como entrada para um plano de execução. Formato: contexto com evidência do repositório, escopo dentro/fora, critérios de aceite verificáveis, notas técnicas com decisões em aberto, e riscos.

---

## Tier 0 — Desbloqueio

Itens pequenos o bastante para dispensar US formal. Recomendado entregar como um lote único.

| # | Item |
|---|---|
| US-01 | Remover a instrumentação de debug do `PrismaService` do `order` (`fetch` para `127.0.0.1:7729` no `onModuleInit`, com dois `$queryRaw` no catálogo do Postgres) |
| US-02 | Corrigir metadados de pacote: `repos/order/package.json` com `"name": "api-gateway"`; `start:prod` apontando para `dist/src/@core/main.js` quando o build emite `dist/@core/main.js` (order e api-gateway) |
| US-03 | Fazer `bun run test` passar nos 5 serviços Nest: `--passWithNoTests` onde não há testes, remover os `test:e2e` que apontam para `test/jest-e2e.json` inexistente, e resolver o import de `bun` em `repos/inventory/src/domain/@shared/id.ts` que quebra a suíte sob Jest |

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

## Tier 3 — Corrigir as garantias

| # | US | Resumo |
|---|---|---|
| US-11 | [DLQ e retry no consumo](./US-11-dlq-e-retry-no-consumo.md) | Substituir o `nack(msg, false, false)` que descarta eventos permanentemente por cadeia de retry com backoff e dead-letter queue |
| US-12 | [Watchdog de timeout da saga](./US-12-watchdog-timeout-saga.md) | Garantir que um pedido converge para estado terminal mesmo quando um participante nunca responde, liberando o estoque reservado |
| US-13 | [Outbox multi-réplica](./US-13-outbox-multi-replica.md) | Claim com `SKIP LOCKED` + reaper + prefetch no consumo. Torna real a escalabilidade horizontal que a arquitetura promete |
| US-20 | [Idempotência e resultado incerto no pagamento](./US-20-idempotencia-e-resultado-incerto-no-pagamento.md) | `paymentId`/decisão determinísticos, porta `PaymentGateway` com verify-before-act, e `IndeterminateOutcomeError` para timeout pós-envio (adiado da US-11) |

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

Observações sobre a ordem:

- **US-06 é independente** e pode ser feita em paralelo com US-04/US-05. Ela é pré-requisito prático de US-07, US-11, US-12 e US-13, porque todas exigem verificação ponta a ponta.
- **US-07 antes de US-11/US-12/US-13** é deliberado: as três corrigem código que hoje vive em três cópias idênticas. Fazê-las antes custa 3x e cria mais oportunidade de drift.
- **US-11 antes de US-12**: com o descarte silencioso ainda ativo, o watchdog vira o mecanismo principal de recuperação e mascara o bug real.
- **US-20 depois de US-11**: o retry do consumer de payment só exige idempotência/resultado incerto quando a reentrega é real; a US-11 entregou a política `fast` e deixou o restante aqui.
- **US-07 e US-08 na mesma janela** evita mover os mesmos imports duas vezes.

## Como delegar

Entregar o arquivo da US ao agente e pedir um plano de execução. As seções "Notas técnicas" contêm decisões deliberadamente em aberto (marcadas como "decidir no plano") — são os pontos onde a escolha depende de investigação que o executor deve fazer, não de preferência arbitrária.

Os únicos itens que realmente exigem plano escrito antes da execução são **US-07** e **US-08**, por tocarem todos os repositórios e serem sensíveis à ordem.
