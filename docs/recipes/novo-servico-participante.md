# Receita — Adicionar um novo serviço participante

Como criar um novo write-model que participa da saga (consome comandos de integração do `order` e emite fatos), no molde de `payment` e `inventory`.

Esta receita é de nível de monorepo: ela cria um **membro novo do workspace**. Para adicionar eventos, commands ou agregados dentro de um serviço que já existe, use [`repos/order/docs/08-recipes.md`](../../repos/order/docs/08-recipes.md).

## O que vem pronto vs. o que você implementa

A regra é uma só: **importe `@tap/kernel`, não copie de outro serviço.**

| Vem pronto de `@tap/kernel` | Você implementa no serviço |
|---|---|
| `AggregateRoot`, `Entity`, `ValueObject`, `Id`, `Cents`, `ToJSON` | Os agregados, entidades e enums do seu contexto |
| `DomainEvent` (classe base) | As subclasses `*.event.ts` e os tipos `*.payload.ts` |
| Portas `DomainEventStore`, `Outbox`, `ProcessedInboundEventRepository` | A porta do seu repositório (`<Agg>Repository`, classe `abstract`) |
| Adapters `PrismaDomainEventStore`, `PrismaOutbox`, `PrismaProcessedInboundEventRepository` | O adapter `<Agg>PrismaRepository` + `<agg>.mapper.ts` |
| `DomainEventPublisher` (event store + outbox na mesma TX) | Os handlers `@Transactional()` que o chamam |
| `OutboxWorkerService` + `OutboxModule` (polling e publicação) | Nada — só importar `OutboxModule` |
| `RabbitmqService` + `RabbitmqModule` (conexão, exchange, assert de fila/binding) | Os consumers finos que chamam `rabbitmq.subscribe(...)` |
| Envelope (`buildDomainEventEnvelope`, `parseDomainEventEnvelope`) | Nada |
| `PrismaModule.forRoot`, `extractSchemaFromUrl`, `PrismaService` | `prisma-kernel.module.ts` (5 linhas de wiring) |
| `AllExceptionsFilter` | Nada — registrar como `APP_FILTER` |

Um arquivo novo em `src/domain/@shared/`, `src/application/@shared/domain-event.*` ou `src/infrastructure/{outbox,rabbitmq,events,processed-inbound}/` significa que o kernel foi duplicado. Não faça.

---

## 1. Membro do workspace

`repos/<serviço>/package.json`. A raiz declara `"workspaces": ["repos/*"]`, então basta criar a pasta.

```json
{
  "name": "<serviço>",
  "private": true,
  "scripts": {
    "build": "prisma generate && nest build",
    "start:dev": "nest start --watch",
    "start:debug": "nest start --debug --watch",
    "start:prod": "node dist/src/@core/main.js",
    "lint": "eslint \"src/**/*.ts\"",
    "lint:fix": "eslint \"src/**/*.ts\" --fix",
    "format:check": "prettier --check --no-error-on-unmatched-pattern \"src/**/*.ts\"",
    "prisma:validate": "prisma validate",
    "typecheck": "tsc --noEmit -p tsconfig.json",
    "test": "bun test --pass-with-no-tests"
  },
  "dependencies": {
    "@tap/kernel": "workspace:*"
  }
}
```

As demais dependências (NestJS 11, Prisma 7, `@nestjs-cls/transactional`, `amqp-connection-manager`, `graphql`) são as mesmas de `repos/inventory/package.json` — copie a lista de lá. `@tap/contracts` só entra se o serviço falar gRPC (hoje, só `order` e `api-gateway`).

Depois: **`bun install` na raiz** (nunca dentro de `repos/<serviço>`; o lockfile canônico é o `bun.lock` da raiz).

### tsconfig

Copie `repos/inventory/tsconfig.json`. Ele já resolve `src/...` como caminho absoluto e aponta o `outDir` para `dist/`. No `tsconfig.build.json`, fixe `"rootDir": "."`: o build compila também o Prisma Client em `generated/`, fora de `src/`, e o `start:prod` acima depende do `main.js` sair em `dist/src/@core/`.

---

## 2. Registrar nos agregadores

O serviço só existe para o time e para o CI depois de aparecer em todos estes lugares:

| Arquivo | O que adicionar |
|---|---|
| [`package.json`](../../package.json) (raiz) | Entrada em `lint`, `lint:fix`, `typecheck`, `format:check`, `build`, `test`, e um atalho `dev:<serviço>`. Se usar Prisma, também em `prisma:generate` e `prisma:validate` |
| [`scripts/dev-all.ts`](../../scripts/dev-all.ts) | Um item no array `procs` com `cwd`, `script` e `inspectPort` livre (os atuais vão até 9233) |
| [`scripts/db-migrate.sh`](../../scripts/db-migrate.sh) | `DEFAULT_<SERVIÇO>_URL`, a variável `DATABASE_URL_<SERVIÇO>` e uma chamada `run_migrate <serviço> "$DATABASE_URL_<SERVIÇO>"` |
| [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) | O `prisma:validate` do serviço no step correspondente, com o `DATABASE_URL` de CI |
| `repos/<serviço>/.env.example` | `DATABASE_URL` com `?schema=<serviço>`, `RABBITMQ_URL`, `PORT` e os defaults do outbox worker (copiar de `repos/inventory/.env.example`) |
| [`AGENTS.md`](../../AGENTS.md) e [`.cursor/rules/events-overview.mdc`](../../.cursor/rules/events-overview.mdc) | Linha na tabela de serviços (porta, schema, papel) e no fluxo da saga |

O `build` da raiz roda `kernel` e `contracts` **antes** dos serviços Nest — mantenha essa ordem ao inserir a entrada nova.

---

## 3. Schema Prisma

`repos/<serviço>/prisma/schema.prisma`. Use [`repos/inventory/prisma/schema.prisma`](../../repos/inventory/prisma/schema.prisma) como molde: ele tem exatamente os quatro blocos obrigatórios.

1. **Agregado(s) de estado** — `id String @id @default(uuid())`, timestamps, enum de status.
2. **`<Aggregate>DomainEvent`** — event store append-only. Obrigatório: `@@unique([aggregateType, aggregateId, aggregateVersion])`. Em schemas com um único tipo de aggregate, `@@unique([aggregateId, aggregateVersion])` é equivalente. O kernel usa `aggregateType + aggregateId` para calcular `nextVersion`.
3. **`MessageOutbox`** + `enum OutboxStatus { PENDING PUBLISHED FAILED }` — obrigatório `@@index([status, createdAt])`, que é o índice do polling do worker. Os campos precisam bater com o delegate esperado pelo kernel (`routingKey`, `envelope`, `status`, `attempts`, `lastError`, `correlationId`, `causationId`, `createdAt`, `publishedAt`, `domainEventId`).
4. **`ProcessedInboundEvent`** — `eventId String @id`, `eventType`, `processedAt`. É a tabela do dedupe at-least-once; obrigatória em qualquer serviço que consome eventos.

O `datasource` não declara `url`: ela vem do `DATABASE_URL` do ambiente, com `?schema=<serviço>` (ver [ADR-001](../adr/ADR-001-schema-por-servico-em-dev.md)). O client é gerado em `generated/prisma/` (artefato de build, não commitar).

```bash
bun run --cwd repos/<serviço> prisma migrate dev --name init
```

---

## 4. Wiring do kernel

### 4.1 `src/infrastructure/prisma/prisma-kernel.module.ts`

Liga o `PrismaClient` gerado do serviço ao `PrismaModule` do kernel. É o arquivo inteiro:

```ts
import { PrismaModule, extractSchemaFromUrl } from '@tap/kernel/infrastructure';
import type { PrismaModuleOptions } from '@tap/kernel/infrastructure';
import { PrismaClient } from '../../../generated/prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString || typeof connectionString !== 'string') {
  throw new Error(
    'DATABASE_URL is missing or invalid. Ensure .env is loaded (e.g. import "dotenv/config" in main.ts).',
  );
}

export const <Serviço>PrismaModule = PrismaModule.forRoot({
  connectionString,
  schema: extractSchemaFromUrl(connectionString),
  Client: PrismaClient as unknown as PrismaModuleOptions['Client'],
});
```

### 4.2 `src/infrastructure/infrastructure.module.ts`

Liga cada porta ao seu adapter. Os três adapters do kernel entram como providers diretos; só o repositório do agregado é seu.

```ts
@Module({
  imports: [<Serviço>PrismaModule, RabbitmqModule, OutboxModule],
  providers: [
    { provide: DOMAIN_EVENT_DELEGATE, useValue: '<serviço>DomainEvent' },
    <Agg>PrismaRepository,
    PrismaDomainEventStore,
    PrismaOutbox,
    PrismaProcessedInboundEventRepository,
    { provide: <Agg>Repository, useExisting: <Agg>PrismaRepository },
    { provide: DomainEventStore, useExisting: PrismaDomainEventStore },
    { provide: Outbox, useExisting: PrismaOutbox },
    {
      provide: ProcessedInboundEventRepository,
      useExisting: PrismaProcessedInboundEventRepository,
    },
  ],
  exports: [
    <Serviço>PrismaModule,
    RabbitmqModule,
    <Agg>Repository,
    DomainEventStore,
    Outbox,
    ProcessedInboundEventRepository,
  ],
})
export class InfrastructureModule {}
```

`DOMAIN_EVENT_DELEGATE` é o **nome da propriedade do delegate no `PrismaClient`** (camelCase do model do passo 3): `'orderDomainEvent'`, `'paymentDomainEvent'`, `'inventoryDomainEvent'`.

> **Único ponto do kernel que precisa mudar para um quarto serviço.** O tipo `DomainEventDelegateName` em [`repos/kernel/src/infrastructure/prisma/prisma.tokens.ts`](../../repos/kernel/src/infrastructure/prisma/prisma.tokens.ts) é uma union fechada com os três nomes atuais. Adicione o seu à union antes de compilar. Tudo o mais no kernel é genérico e não deve ser tocado.

### 4.3 `src/@core/app.module.ts`

Molde em [`repos/order/src/@core/app.module.ts`](../../repos/order/src/@core/app.module.ts). Pontos obrigatórios:

- `ClsModule.forRoot` com `ClsPluginTransactional` + `TransactionalAdapterPrisma` (`prismaInjectionToken: PrismaClient`, `sqlFlavor: 'postgresql'`). Sem isso, `@Transactional()` não propaga e o outbox deixa de ser atômico.
- `GraphQLModule.forRoot` com `autoSchemaFile` (todo serviço expõe ao menos a query `health`, que o `realtime` faz poll).
- `CqrsModule.forRoot()`, o `PrismaModule` do serviço, `RabbitmqModule`, `ApplicationModule`, `EntrypointModule`.
- `{ provide: APP_FILTER, useClass: AllExceptionsFilter }`.

O `OutboxModule` (que instancia o `OutboxWorkerService`) entra pelo `InfrastructureModule`.

---

## 5. Domínio, aplicação e entrypoint

A partir daqui é só o seu contexto, e as receitas do docset canônico se aplicam sem alteração:

- Agregado, eventos e payloads: [Receita A e D](../../repos/order/docs/08-recipes.md).
- Consumir os comandos de integração do `order` e emitir os fatos de volta: [Receita C](../../repos/order/docs/08-recipes.md) — inclui o consumer fino, o dedupe por `inboundEventId` e a propagação de `correlationId`/`causationId`.
- Convenções de nome, camada e anti-padrões: [`02-folder-structure.md`](../../repos/order/docs/02-folder-structure.md) e [`07-conventions-and-rules.md`](../../repos/order/docs/07-conventions-and-rules.md).

Do lado do `order`, o novo participante exige: routing keys dos comandos e dos fatos, os eventos de comando emitidos pelo agregado, os consumers dos fatos e os passos correspondentes em `OrderSagaStep`.

---

## 6. Checklist de conclusão

- [ ] `bun install` rodado **na raiz**; nenhum lockfile em `repos/<serviço>/`.
- [ ] Nenhum arquivo copiado do kernel para dentro do serviço.
- [ ] `DomainEventDelegateName` estendido no kernel com o novo delegate.
- [ ] Schema com os quatro blocos e migration inicial commitada.
- [ ] `.env.example` completo; `.env` **não** commitado.
- [ ] Serviço presente em `package.json` (raiz), `dev-all.ts`, `db-migrate.sh` e `ci.yml`.
- [ ] Tabela de serviços atualizada em `AGENTS.md` e `events-overview.mdc`.
- [ ] `bun run lint`, `bun run typecheck`, `bun run build` e `bun run test` passam na raiz.
- [ ] Fluxo verificado ponta a ponta: `bun run dev:up`, `bun run db:migrate`, `bun run dev:all`, e um `createOrder` percorre a saga até o estado terminal.

## Quando divergir

Um serviço que não é write-model (o caso do `realtime`, que só faz fan-out) não segue esta receita — ver [`repos/realtime/docs/README.md`](../../repos/realtime/docs/README.md). Qualquer divergência estrutural nova exige um ADR em [`docs/adr/`](../adr/README.md) **antes** do código.
