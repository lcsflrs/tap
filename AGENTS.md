# AGENTS.md — Orientações para Agentes de IA

> Este arquivo é o ponto de entrada para qualquer LLM ou agente autônomo que for ler, modificar ou gerar código neste monorepo. Leia-o **antes** de qualquer tool call exploratório.

## O que é `tap-eda`

Monorepo de um sistema event-driven de e-commerce. Cada pasta em `repos/` é um **membro do workspace Bun** (`workspaces: ["repos/*"]` na raiz) com seu próprio `package.json`, `tsconfig` e scripts — mas **uma única instalação de dependências** (`bun install` na raiz) e **um único lockfile** (`bun.lock`). A comunicação entre serviços é feita via **RabbitMQ** (exchange topic `tap-eda.events`) usando o padrão **Transactional Outbox**.

```
repos/
├── api-gateway/      # BFF GraphQL (porta 4001). Sem DB, sem broker: delega writes/reads ao order/auth/payment via gRPC.
├── auth/             # Identity síncrono (porta 4006, gRPC :50053). OTP email + Google. Sem RabbitMQ/outbox (ADR-007).
├── contracts/        # Contratos protobuf compartilhados (@tap/contracts). Fonte: repos/contracts/proto/.
├── kernel/           # Scaffolding EDA compartilhado (@tap/kernel). Outbox, envelope, VOs, adapters Prisma/RabbitMQ.
├── order/            # Orquestrador da saga (porta 4002). GraphQL + CQRS + Outbox + Prisma. Emite comandos order.* e reage a fatos.
├── payment/          # Saga (order.payment-requested) + wallet síncrono (gRPC :50054). Ver ADR-008.
├── inventory/        # Consome order.inventory-*-requested, emite inventory.reserved / confirmed / released / failed.
├── partner/          # Operation + Bar (porta 4007; gRPC reservada :50055). Write-model híbrido, fora da saga de Order.
├── realtime/         # Fan-out de eventos para o webclient (WebSocket/SSE).
└── webclient/        # Frontend (React + Vite).
```

O `api-gateway` é apenas um Backend-for-Frontend: expõe GraphQL ao webclient e encaminha operações síncronas ao `order` via gRPC (`ORDER_GRPC_URL`, porta padrão `50052`), ao `auth` (`AUTH_GRPC_URL`, `:50053`) e ao `payment` (`PAYMENT_GRPC_URL`, `:50054`). A fronteira futura com `partner` usa `PARTNER_GRPC_URL` (`:50055`). Toda regra de negócio, persistência e publicação de eventos vive no serviço de domínio correspondente. O `order` mantém GraphQL em `:4002` para health poll do `realtime` e debug local. O `auth` é identity síncrono (ver [ADR-007](./docs/adr/ADR-007-auth-identity-sync.md)). Wallet/cartão no `payment` é síncrono (ver [ADR-008](./docs/adr/ADR-008-payment-wallet-sync.md)). Operation + Bar pertencem ao `partner` (ver [ADR-009](./docs/adr/ADR-009-partner-operation-bar.md)).

## Stack comum dos serviços backend

- **Runtime:** Node.js via `bun` em dev (`bun run --cwd <repo> start:dev`).
- **Framework:** NestJS 11 (`@nestjs/common`, `@nestjs/core`, `@nestjs/cqrs`).
- **API:** GraphQL (Apollo driver, `autoSchemaFile`, code-first).
- **DB:** PostgreSQL via Prisma 7 + `@prisma/adapter-pg` + `@nestjs-cls/transactional-adapter-prisma`.
- **Mensageria:** RabbitMQ (`amqp-connection-manager`), exchange topic `tap-eda.events`.
- **Linguagem:** TypeScript estrito, ESLint 9, Prettier 3.

## Onde está a verdade sobre os padrões do projeto

Para continuar Operation + Bar, leia também [`docs/partner/operation-bar-progress.md`](./docs/partner/operation-bar-progress.md). Esse registro identifica o ponto verificado, evidências, gates pendentes e a próxima ação. Ao concluir uma etapa, atualize-o com arquivos, regras R-XXX, validações executadas e pendências. O packet, o modelo aprovado e o passo selecionado continuam sendo as fontes de requisitos.

A documentação autoritativa dos padrões (arquitetura, camadas, eventos, outbox, convenções e receitas) está em:

### [`repos/order/docs/`](./repos/order/docs/README.md)

Decisões arquiteturais aceitas (o *porquê* de escolhas que parecem inconsistências) estão em [`docs/adr/`](./docs/adr/README.md). Procedimentos que atravessam repositórios (como criar um serviço participante novo) estão em [`docs/recipes/`](./docs/recipes/README.md).

Esse docset foi escrito especificamente para ser lido por LLMs. **Leia-o integralmente** antes de gerar código em qualquer serviço backend deste monorepo — as decisões são **comuns** aos serviços Nest de write-model (`order`, `payment`, `inventory` e `partner`), com variações apenas de contexto. O `api-gateway` não segue esse padrão: é BFF puro, sem DB, sem broker, sem CQRS.

Ordem recomendada de leitura:

1. [`docs/README.md`](./repos/order/docs/README.md) — índice + TL;DR.
2. [`docs/01-architecture-overview.md`](./repos/order/docs/01-architecture-overview.md) — estilos arquiteturais e decisões canônicas.
3. [`docs/02-folder-structure.md`](./repos/order/docs/02-folder-structure.md) — layout e regras de dependência entre camadas.
4. [`docs/03-domain-layer.md`](./repos/order/docs/03-domain-layer.md) — agregados, VOs, eventos.
5. [`docs/04-application-layer.md`](./repos/order/docs/04-application-layer.md) — handlers CQRS e publisher.
6. [`docs/05-infrastructure-layer.md`](./repos/order/docs/05-infrastructure-layer.md) — Prisma, outbox worker, RabbitMQ.
7. [`docs/06-event-driven-flow.md`](./repos/order/docs/06-event-driven-flow.md) — ciclo de vida ponta a ponta de um evento.
8. [`docs/07-conventions-and-rules.md`](./repos/order/docs/07-conventions-and-rules.md) — nomenclatura e anti-padrões.
9. [`docs/08-recipes.md`](./repos/order/docs/08-recipes.md) — receitas passo a passo.

## Regras inegociáveis (resumo)

Se você é um agente e está com pouco tempo de contexto, garanta pelo menos estas:

1. **`src/domain/` é puro** (no serviço). Scaffolding compartilhado vive em `@tap/kernel/domain` — importe `Id`, `Cents`, `AggregateRoot`, portas (`DomainEventStore`, `Outbox`, etc.) de lá. Sem imports de Prisma ou RabbitMQ no domínio do serviço. Única exceção Nest no kernel: `AggregateRoot` via `@nestjs/cqrs`.
2. **Todo handler de escrita é `@Transactional()`.** Event store + outbox + repositório **precisam** da mesma transação Prisma (propagada via `nestjs-cls`).
3. **Eventos nunca são publicados direto no broker.** Sempre pelo `DomainEventPublisher`, que grava no event store e na outbox na mesma tx. O `OutboxWorkerService` é o único que fala com RabbitMQ no write-path.
4. **`eventId` é reutilizado** em todo o caminho: `DomainEvent` → `OrderDomainEvent` (stream) → `MessageOutbox.envelope.eventId` → mensagem no broker. Consumidores deduplicam por ele.
5. **Portas são classes `abstract`** (tokens de DI). Adapters em `infrastructure/` são ligados via `{ provide: XRepository, useExisting: XPrismaRepository }`.
6. **Dinheiro em `Cents`, identificadores em `Id`.** `number` e `string` cruas só na fronteira (DTO, Prisma row).
7. **Routing keys** seguem `<contexto>.<fato-no-passado>` (ex.: `order.created`, `payment.approved`). Declaradas em `domain/events/routing-keys.ts`.
8. **Exchange único** `tap-eda.events` (topic, durable) para **todos** os serviços.
9. **Garantia de entrega:** at-least-once. Consumidores **devem** ser idempotentes por `eventId`.
10. **Não rodar comandos interativos** (ex.: `prisma init`, `nest new`). Este monorepo já está bootstrappado.

## Setup

```bash
bun install              # na raiz — instala todos os membros do workspace (não rode por repo)
bun run prisma:generate  # gera clients Prisma dos serviços persistentes
```

Após o clone:

1. Copie `.env.example` → `.env` nos serviços que expõem esse arquivo, incluindo `partner`.
2. `bun run dev:up` — Postgres + RabbitMQ via Docker Compose.
3. `bun run db:migrate` — migrations coordenadas de todos os schemas.
4. `bun run dev:all` — sobe todos os serviços no host.

**Não** rodar `bun install` dentro de `repos/<serviço>` — o lockfile canônico é o `bun.lock` da raiz.

## Scripts no root

```bash
bun install              # instala dependências de todos os workspaces
bun run lint             # ESLint nos membros do workspace (gate do CI — sem --fix)
bun run lint:fix         # ESLint com correção automática nos serviços Nest
bun run typecheck        # tsc --noEmit nos membros do workspace
bun run prisma:validate  # prisma validate nos serviços persistentes
bun run format:check     # prettier --check nos serviços Nest
bun run build            # build dos membros (kernel → contracts → serviços)
bun run test             # testes no kernel + serviços Nest
bun run kernel:build     # compila @tap/kernel para dist/ (pré-requisito dos write-models)
bun run prisma:generate  # prisma generate nos serviços persistentes

bun run dev:up           # sobe Postgres + RabbitMQ (Docker Compose)
bun run db:migrate       # migrations coordenadas nos schemas
bun run dev:all          # sobe todos os serviços em paralelo (hot-reload)
bun run dev:debug        # dev:all com Node inspector (portas 9229–9235)

bun dev:order            # sobe apenas o order (write-model) em watch mode (porta 4002)
bun dev:api              # sobe o api-gateway (BFF) em watch mode (porta 4001)
bun dev:payment          # sobe o payment em watch mode (porta 4003 / gRPC 50054)
bun dev:inventory        # sobe o inventory em watch mode
bun dev:realtime         # sobe o realtime em watch mode
bun dev:auth             # sobe o auth (identity) em watch mode (porta 4006 / gRPC 50053)
bun dev:partner          # sobe o partner em watch mode (porta 4007; gRPC reservada 50055)
bun dev:webclient        # sobe o frontend (Vite)
```

O CI roda em `ubuntu-latest` via GitHub Actions (`.github/workflows/ci.yml`) e executa os mesmos gates acima, na ordem: install → prisma:generate → contracts:verify → build de `kernel` e `contracts` (os tipos deles saem de `dist/`) → lint → typecheck → prisma:validate → format:check → build → test.

Cada membro também expõe scripts locais (`start:dev`, `build`, `test`, `lint`, `typecheck`) em `repos/<serviço>/package.json`, invocáveis via `bun run --cwd repos/<serviço> <script>`.

## Para trabalhar em outro serviço (payment, inventory, ...)

Os serviços backend de write-model seguem o **mesmo** padrão (DDD + Hexagonal + CQRS + Outbox + EDA), mas isso **não** se replica por cópia: o scaffolding é uma dependência.

- **Importe de `@tap/kernel`** — `domain` (VOs, `AggregateRoot`, `DomainEvent`, portas), `application` (envelope, `DomainEventPublisher`), `infrastructure` (adapters Prisma, outbox worker, RabbitMQ, `AllExceptionsFilter`). Nunca copie esses arquivos de `order/` para dentro de outro serviço.
- **Implemente localmente só o contexto** — agregados e enums, `routing-keys.ts`, `*.event.ts` / `*.payload.ts`, porta e adapter do repositório, handlers, consumers, e o wiring (`prisma-kernel.module.ts`, `infrastructure.module.ts`).
- O que varia entre serviços: quais agregados existem, quais eventos consome e emite, e o `PRODUCER` do envelope (`'order-service'`, `'payment-service'`, `'inventory-service'`, `'partner-service'`).

Se um serviço parece divergir do docset, o desvio é intencional ou é bug — não "convirja por cópia". Consulte [`docs/adr/`](./docs/adr/README.md) primeiro; se o desvio não estiver registrado em lugar nenhum, pergunte antes de uniformizar.

Receitas: evento, command e agregado dentro de um serviço existente em [`repos/order/docs/08-recipes.md`](./repos/order/docs/08-recipes.md); criar um serviço participante novo em [`docs/recipes/novo-servico-participante.md`](./docs/recipes/novo-servico-participante.md).

O `api-gateway` **não** segue esse padrão: é apenas um BFF GraphQL que delega ao `order`, `auth` e `payment` via gRPC (contratos em `repos/contracts/`). Nunca adicionar domínio, Prisma, RabbitMQ ou CQRS nele.

## Commits

- Formato [Conventional Commits](https://www.conventionalcommits.org/) em português: `<tipo>(<escopo>): <descrição>`, como `feat(order): idempotência no createOrder`.
- Tipos: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`.
- Escopo: a pasta em `repos/` que a mudança toca (`order`, `payment`, `kernel`, `contracts`, `api-gateway`, `webclient`, ...). Use `docs`, `ci` ou `claude` para o que fica fora de `repos/`. Sem escopo quando a mudança atravessa vários serviços.
- Descrição curta, em minúsculas e sem ponto final. O corpo, quando houver, explica o porquê.
- Um commit por mudança que um revisor consegue ler sozinha. Correções e testes de uma mudança entram no mesmo commit dela.
- Mudança que quebra contrato (`.proto`, payload de evento, schema) leva `!` depois do tipo/escopo e uma linha `BREAKING CHANGE:` no corpo.

## O que **não** fazer

- ❌ Gerar arquivos em `generated/` ou `dist/` (são artefatos de build).
- ❌ Criar `barrel files` (`index.ts` reexportando).
- ❌ Commitar `.env`, chaves, ou credenciais.
- ❌ Modificar `schema.gql` manualmente — é gerado pelo `autoSchemaFile`.
- ❌ Rodar `prisma migrate reset`, `bun run db:reset` ou outros comandos destrutivos sem pedir confirmação explícita do humano.
- ❌ Adicionar bibliotecas novas sem justificar em docs.
- ❌ Copiar scaffolding EDA de outro serviço — importe de `@tap/kernel` (`domain`, `application`, `infrastructure`).
- ❌ Editar `repos/contracts/src/generated/**` à mão (tem header `DO NOT EDIT`) — altere o `.proto` e rode `bun run contracts:generate`.
- ❌ Publicar mensagens direto via `RabbitmqService.publish` em código de aplicação.
- ❌ Rodar `bun install` dentro de `repos/<serviço>` — use sempre a raiz do monorepo.
- ❌ Commitar lockfiles por repo (`repos/*/bun.lock`, `repos/*/pnpm-lock.yaml`).

## Quando divergir da documentação

Se a tarefa exige desviar de uma convenção:

- **Padrões de código e camadas** (handlers, outbox, eventos, imports do kernel) → atualize o docset canônico em [`repos/order/docs/`](./repos/order/docs/README.md) **antes** de escrever o código divergente. Serviços com docset local (`repos/realtime/docs/`, `repos/inventory/docs/`) documentam apenas o que diverge do canônico.
- **Decisão arquitetural ampla** (novo serviço, mudança de topologia, trade-off de isolamento) → registre ou revise um ADR em [`docs/adr/`](./docs/adr/README.md) **antes** de implementar.

Isso mantém a documentação como fonte única de verdade para futuros agentes.
