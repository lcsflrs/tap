# 02 — Estrutura de Pastas e Regras de Camada

> Esta é a estrutura **autoritativa**. Se um novo arquivo não encaixa aqui, a convenção está errada — atualize este documento antes de criar o arquivo.

## Layout canônico

```
repos/api-gateway/
├── prisma/
│   ├── schema.prisma              # Fonte única de verdade do banco
│   └── migrations/
├── generated/
│   └── prisma/                    # Gerado por `prisma generate` (não editar)
├── src/
│   ├── @core/                     # Bootstrap do Nest
│   │   ├── main.ts                # NestFactory.create + CORS + listen
│   │   ├── app.module.ts          # Importa ClsModule, GraphQLModule, CqrsModule, Application, Infrastructure, Entrypoint
│   │   └── health.resolver.ts     # Query { health }
│   │
│   ├── domain/                    # ❗ Zero dependências de framework (só @nestjs/cqrs.AggregateRoot via @shared)
│   │   ├── @shared/               # Primitivas: AggregateRoot, Entity, Id, Cents, ValueObject, ToJSON
│   │   ├── model/                 # Agregados + entidades + enums de domínio
│   │   ├── events/                # DomainEvent abstrato, subclasses, payloads e routing-keys
│   │   ├── outbox/                # Contrato `Outbox` (porta)
│   │   └── repositories/          # Contratos `XRepository` (portas)
│   │
│   ├── application/               # Casos de uso (CQRS write-side)
│   │   ├── application.module.ts  # Agrega módulos de aplicação
│   │   ├── @shared/
│   │   │   ├── domain-event.publisher.ts  # Orquestra stream + outbox
│   │   │   └── domain-event.envelope.ts   # Monta o envelope publicado
│   │   ├── event-log/dto/         # DTOs usados por resolvers de leitura que vivem em infra (é permitido)
│   │   └── <contexto>/            # Ex.: `order/`
│   │       ├── <contexto>.module.ts
│   │       ├── commands/          # `xxx.handler.ts` com a classe Command + @CommandHandler
│   │       ├── dto/               # @InputType e @ObjectType do GraphQL
│   │       └── factories/         # Builders puros que montam agregados a partir do DTO
│   │
│   ├── infrastructure/            # Adapters (implementações das portas) e entrypoints
│   │   ├── infrastructure.module.ts  # Liga cada contrato ao seu adapter com `useExisting`
│   │   ├── prisma/                # PrismaService + PrismaModule (Global)
│   │   ├── rabbitmq/              # RabbitmqService + RabbitmqModule
│   │   ├── repositories/          # Implementações Prisma dos repositórios de domínio + mappers
│   │   ├── events/                # Implementação Prisma do `DomainEventStore`
│   │   ├── outbox/                # `PrismaOutbox` + `OutboxWorkerService` + `OutboxModule`
│   │   └── entrypoint/            # Resolvers GraphQL (Mutations/Queries) + EntrypointModule
│   │
│   └── schema.gql                 # Gerado (autoSchemaFile); committed para auditoria de contrato
```

## Regras de dependência entre camadas

Direção permitida: **`entrypoint → application → domain`** e **`infrastructure (adapters) → domain`**.

| De ↓ / Para → | `domain` | `application` | `infrastructure` | `@core` |
|---|---|---|---|---|
| `domain` | ✅ (interno) | ❌ | ❌ | ❌ |
| `application` | ✅ | ✅ (interno) | ❌ (via porta, nunca importa adapter) | ❌ |
| `infrastructure` | ✅ | ✅ (para reusar publisher / DTOs) | ✅ (interno) | ❌ |
| `@core` | ✅ | ✅ | ✅ | ✅ |

### Regras duras

1. **`src/domain/**` não importa `@nestjs/common`, `@nestjs/graphql`, Prisma, RabbitMQ, nem nada de `application/` ou `infrastructure/`.** Única exceção tolerada: `@nestjs/cqrs` via `@shared/aggregate-root.ts` (para herdar o `AggregateRoot` que provê `apply`/`getUncommittedEvents`).
2. **`src/application/**` importa apenas `domain/` (portas/agregados) e primitivas do Nest (`@Injectable`, CQRS, `@nestjs-cls/transactional`). Nunca importa Prisma/RabbitMQ.**
3. **Implementações de porta ficam em `infrastructure/`** e são ligadas no `InfrastructureModule` via `{ provide: XRepository, useExisting: XPrismaRepository }`.
4. **DTOs GraphQL (`@InputType`, `@ObjectType`) vivem em `application/<contexto>/dto/`.** Resolvers (`@Resolver`, `@Mutation`, `@Query`) vivem em `infrastructure/entrypoint/`.
5. **Mappers Prisma ↔ Domínio** ficam em `infrastructure/repositories/<aggregate>.mapper.ts`. Nunca em `domain/`.
6. **`generated/prisma/`** só é importada em `infrastructure/` e (excepcionalmente) em `application/` quando o tipo `OrderStatus` do Prisma é reutilizado como `@Field` do GraphQL — ver `created-order.model.ts`.
7. **Tokens de injeção**: classes `abstract` do `domain/` servem como token. Não usar strings nem `Symbol` para DI.
8. **Barrel files (`index.ts`) não são usados.** Sempre caminhos completos.

## Onde cada tipo de arquivo vai (cheat sheet)

| Quero adicionar... | Vai em... |
|---|---|
| Um novo agregado `Payment` | `domain/model/payment.aggregate.ts` + (se precisar) `domain/model/payment-*.ts` |
| Um novo evento `PaymentApproved` | `domain/events/payment-approved.event.ts` + `...payload.ts` + entrada em `domain/events/routing-keys.ts` |
| Contrato de repositório | `domain/repositories/payment.repository.ts` (classe `abstract`) |
| Implementação Prisma | `infrastructure/repositories/payment-prisma.repository.ts` + `payment.mapper.ts` |
| Novo command | `application/payment/commands/approve-payment.handler.ts` (contém `ApprovePaymentCommand` **e** `ApprovePaymentHandler`) |
| Input/Output GraphQL | `application/payment/dto/*.input.ts` / `*.model.ts` |
| Builder a partir do DTO | `application/payment/factories/approve-payment.factory.ts` |
| Mutation que dispara o command | `infrastructure/entrypoint/payment.resolver.ts` |
| Módulo do contexto | `application/payment/payment.module.ts` + registrar em `ApplicationModule` |

## Convenção de nome de arquivo

- `kebab-case.{sufixo}.ts` — ex.: `order-created.event.ts`, `create-order.handler.ts`, `order-prisma.repository.ts`.
- Sufixos reservados: `.aggregate.ts`, `.entity.ts`, `.event.ts`, `.payload.ts`, `.handler.ts`, `.factory.ts`, `.input.ts`, `.model.ts` (= `@ObjectType`), `.repository.ts`, `.mapper.ts`, `.module.ts`, `.service.ts`, `.resolver.ts`, `.store.ts`, `.enum.ts`, `.spec.ts`.
- Um arquivo, uma responsabilidade. **Exceção aceita:** o arquivo `*.handler.ts` pode exportar a classe `Command` + a classe `Handler` (ver `create-order.handler.ts`).
