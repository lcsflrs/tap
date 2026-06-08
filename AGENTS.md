# AGENTS.md — Orientações para Agentes de IA

> Este arquivo é o ponto de entrada para qualquer LLM ou agente autônomo que for ler, modificar ou gerar código neste monorepo. Leia-o **antes** de qualquer tool call exploratório.

## O que é `tap-eda`

Monorepo de um sistema event-driven de e-commerce. Cada pasta em `repos/` é um serviço independente com seu próprio `package.json`, `tsconfig`, e ciclo de build. A comunicação entre serviços é feita via **RabbitMQ** (exchange topic `tap-eda.events`) usando o padrão **Transactional Outbox**.

```
repos/
├── api-gateway/      # BFF GraphQL (porta 4001). Sem DB, sem broker: delega tudo via graphql-request ao order.
├── order/            # Orquestrador da saga (porta 4002). GraphQL + CQRS + Outbox + Prisma. Emite comandos order.* e reage a fatos.
├── payment/          # Consome order.payment-requested, emite payment.approved / payment.failed.
├── inventory/        # Consome order.inventory-*-requested, emite inventory.reserved / confirmed / released / failed.
├── notification/     # Consome eventos de negócio e envia notificações.
├── realtime/         # Fan-out de eventos para o webclient (WebSocket/SSE).
└── webclient/        # Frontend (React + Vite).
```

O `api-gateway` é apenas um Backend-for-Frontend: expõe o schema que o webclient consome e encaminha as operações para os serviços de domínio. Toda regra de negócio, persistência e publicação de eventos vive em `order/` (e análogos nos demais serviços backend).

## Stack comum dos serviços backend

- **Runtime:** Node.js via `bun` em dev (`bun run --cwd <repo> start:dev`).
- **Framework:** NestJS 11 (`@nestjs/common`, `@nestjs/core`, `@nestjs/cqrs`).
- **API:** GraphQL (Apollo driver, `autoSchemaFile`, code-first).
- **DB:** PostgreSQL via Prisma 7 + `@prisma/adapter-pg` + `@nestjs-cls/transactional-adapter-prisma`.
- **Mensageria:** RabbitMQ (`amqp-connection-manager`), exchange topic `tap-eda.events`.
- **Linguagem:** TypeScript estrito, ESLint 9, Prettier 3.

## Onde está a verdade sobre os padrões do projeto

A documentação autoritativa dos padrões (arquitetura, camadas, eventos, outbox, convenções e receitas) está em:

### [`repos/order/docs/`](./repos/order/docs/README.md)

Esse docset foi escrito especificamente para ser lido por LLMs. **Leia-o integralmente** antes de gerar código em qualquer serviço backend deste monorepo — as decisões são **comuns** a todos os serviços Nest de write-model (order, payment, inventory, notification, realtime), com variações apenas de contexto. O `api-gateway` não segue esse padrão: é BFF puro, sem DB, sem broker, sem CQRS.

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

1. **`src/domain/` é puro.** Sem imports de `@nestjs/common`, Prisma, RabbitMQ, ou de `application/`/`infrastructure/`. Única exceção: `AggregateRoot` do `@nestjs/cqrs` via `domain/@shared/aggregate-root.ts`.
2. **Todo handler de escrita é `@Transactional()`.** Event store + outbox + repositório **precisam** da mesma transação Prisma (propagada via `nestjs-cls`).
3. **Eventos nunca são publicados direto no broker.** Sempre pelo `DomainEventPublisher`, que grava no event store e na outbox na mesma tx. O `OutboxWorkerService` é o único que fala com RabbitMQ no write-path.
4. **`eventId` é reutilizado** em todo o caminho: `DomainEvent` → `OrderDomainEvent` (stream) → `MessageOutbox.envelope.eventId` → mensagem no broker. Consumidores deduplicam por ele.
5. **Portas são classes `abstract`** (tokens de DI). Adapters em `infrastructure/` são ligados via `{ provide: XRepository, useExisting: XPrismaRepository }`.
6. **Dinheiro em `Cents`, identificadores em `Id`.** `number` e `string` cruas só na fronteira (DTO, Prisma row).
7. **Routing keys** seguem `<contexto>.<fato-no-passado>` (ex.: `order.created`, `payment.approved`). Declaradas em `domain/events/routing-keys.ts`.
8. **Exchange único** `tap-eda.events` (topic, durable) para **todos** os serviços.
9. **Garantia de entrega:** at-least-once. Consumidores **devem** ser idempotentes por `eventId`.
10. **Não rodar comandos interativos** (ex.: `prisma init`, `nest new`). Este monorepo já está bootstrappado.

## Scripts no root

```bash
bun dev:order         # sobe o order (write-model) em watch mode (porta 4002)
bun dev:api-gateway   # sobe o api-gateway (BFF) em watch mode (porta 4001)
bun dev:payment       # sobe o payment em watch mode
bun dev:webclient     # sobe o frontend (Vite)
```

Cada serviço tem seus próprios scripts (`start:dev`, `build`, `test`, `lint`) em `repos/<serviço>/package.json`.

## Para replicar os padrões em outro serviço (payment, inventory, ...)

Os serviços backend de write-model seguem o **mesmo** padrão de `order` (DDD + Hexagonal + CQRS + Outbox + EDA). As diferenças são só de contexto:

- Quais agregados existem (`Payment`, `Inventory`, etc.).
- Quais eventos consome e quais emite.
- Qual é o valor de `PRODUCER` no envelope (`'payment'`, `'inventory'`, ...).

Antes de editar um serviço diferente, confira se ele já implementa os mesmos padrões do docset. Se encontrar divergência não documentada, **adote o padrão do `order/docs/`** a menos que exista justificativa local explícita.

O `api-gateway` **não** segue esse padrão: é apenas um BFF GraphQL que delega ao `order` (e, futuramente, a outros serviços) via `graphql-request`. Nunca adicionar domínio, Prisma, RabbitMQ ou CQRS nele.

## O que **não** fazer

- ❌ Gerar arquivos em `generated/` ou `dist/` (são artefatos de build).
- ❌ Criar `barrel files` (`index.ts` reexportando).
- ❌ Commitar `.env`, chaves, ou credenciais.
- ❌ Modificar `schema.gql` manualmente — é gerado pelo `autoSchemaFile`.
- ❌ Rodar `prisma migrate reset` ou comandos destrutivos sem pedir confirmação explícita do humano.
- ❌ Adicionar bibliotecas novas sem justificar em docs.
- ❌ Duplicar lógica do `DomainEventPublisher` dentro de handlers.
- ❌ Publicar mensagens direto via `RabbitmqService.publish` em código de aplicação.

## Quando divergir da documentação

Se a tarefa exige desviar de uma convenção, **atualize `repos/api-gateway/docs/`** (ou crie um `docs/` equivalente no serviço afetado) **antes** de escrever o código divergente. Isso mantém o docset como fonte única de verdade para futuros agentes.
