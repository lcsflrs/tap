# order (e serviços de domínio) — Documentação para LLMs

> Este diretório descreve, de forma determinística, como o serviço `order` está estruturado e **quais decisões devem ser reproduzidas** ao adicionar novo código. É o docset **canônico** dos write-models (`order`, `payment`, `inventory`). Foi escrito para que outra LLM (ou desenvolvedor) possa ler os arquivos e continuar o trabalho sem inferir convenções a partir de exemplos.
>
> **Atenção:** os capítulos 01 e 03–06 foram escritos antes da extração do `@tap/kernel`. Os caminhos citados foram corrigidos, mas os intervalos de linha nas citações de código podem estar defasados. Onde houver conflito, valem [`02-folder-structure.md`](./02-folder-structure.md) e [`08-recipes.md`](./08-recipes.md), que estão sincronizados com o código atual.
>
> **Se você é uma LLM:** leia os arquivos nesta ordem antes de escrever código neste repositório. Siga as regras literalmente — elas foram extraídas do código existente.

## Índice

| # | Arquivo | O que contém |
|---|---------|--------------|
| 1 | [`01-architecture-overview.md`](./01-architecture-overview.md) | Estilos arquiteturais usados (DDD tático, Arquitetura Hexagonal, CQRS, EDA, Transactional Outbox) e como se combinam. |
| 2 | [`02-folder-structure.md`](./02-folder-structure.md) | Layout exato de `src/` e o que **pode** e **não pode** existir em cada camada. |
| 3 | [`03-domain-layer.md`](./03-domain-layer.md) | Aggregates, Entities, Value Objects, Domain Events, Repositories (contratos). |
| 4 | [`04-application-layer.md`](./04-application-layer.md) | Command handlers (CQRS), DTOs, factories, `DomainEventPublisher`, transações. |
| 5 | [`05-infrastructure-layer.md`](./05-infrastructure-layer.md) | Prisma + CLS transacional, Event Store, Outbox Worker, RabbitMQ, resolvers GraphQL. |
| 6 | [`06-event-driven-flow.md`](./06-event-driven-flow.md) | Ciclo de vida ponta-a-ponta de um evento (`order.created` como referência). |
| 7 | [`07-conventions-and-rules.md`](./07-conventions-and-rules.md) | Convenções de código, naming, imports, o que **nunca** fazer. |
| 8 | [`08-recipes.md`](./08-recipes.md) | Receitas passo a passo: novo evento, novo agregado, novo command, novo consumer. |

## TL;DR em uma página

- **Stack:** NestJS 11 + `@nestjs/cqrs` + `@nestjs/graphql` (Apollo) + Prisma 7 (PostgreSQL) + RabbitMQ + `nestjs-cls` com `@nestjs-cls/transactional` (Prisma adapter). TypeScript estrito.
- **Camadas:** `domain/` (puro, sem frameworks), `application/` (CQRS handlers + DTOs), `infrastructure/` (Prisma, RabbitMQ, resolvers GraphQL, outbox worker), `@core/` (bootstrap).
- **Padrão de escrita:** Mutation GraphQL → `CommandBus.execute(CreateXxxCommand)` → `@Transactional()` handler → `Aggregate.create()` emite `DomainEvent` → `repository.save()` + `DomainEventPublisher.publishFrom(aggregate, { producer })` → escreve no Event Store e na Outbox na **mesma** transação.
- **Padrão de publicação:** `OutboxWorkerService` faz polling na tabela `MessageOutbox` (status `PENDING`), publica no exchange topic `tap-eda.events` via RabbitMQ e marca `PUBLISHED`. Garantia: **at-least-once** (consumidores deduplicam por `eventId`).
- **Correlação:** cada fluxo recebe um `correlationId` (UUID). Ele é retornado na mutation, gravado no envelope e na linha da outbox — serve para a query `eventTimeline(correlationId)` e para rastrear o fluxo entre serviços.
- **Valores monetários:** sempre em centavos (`Cents` value object). **Nunca** usar `number` solto para dinheiro.
- **IDs:** sempre envelopados em `Id` (value object) no domínio. Strings só na fronteira (DTO/Prisma).
- **Eventos de domínio:** estendem `DomainEvent`, emitidos via `this.apply(...)` no agregado, e **sempre** saem pelo `DomainEventPublisher` (nunca direto na fila).

## Como usar este docset ao gerar código

1. Leia o arquivo correspondente à camada onde a mudança ocorre.
2. Procure em [`08-recipes.md`](./08-recipes.md) se existe uma receita equivalente à tarefa — siga literalmente.
3. Consulte [`07-conventions-and-rules.md`](./07-conventions-and-rules.md) antes de finalizar (nomes, imports, exports).
4. Se precisar desviar de uma convenção, **documente o motivo em `docs/` antes de mesclar o código** (não no código).
