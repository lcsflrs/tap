# 07 — Convenções e Regras

## TypeScript

- Sempre TypeScript estrito. Evitar `any`; usar `unknown` + narrow.
- `type` para shapes inertes (payloads, DTOs de contrato interno). `interface` para contratos que podem ser implementados (ex.: `DomainEventSource`, `ValueObject`, `Entity`).
- `readonly` em campos imutáveis. `private readonly _field` para campos internos de VO/entidade. Expor via getter, não direto.
- `abstract class` para contratos que servem como **token** de DI. `interface` **não** pode ser token no Nest.
- `enum` com valores string explícitos (`FOO = 'FOO'`) — nunca numérico para domínio.
- `Record<string, unknown>` para JSON dinâmico (ex.: envelope cru). Jamais `object` sem parametrização.

## NestJS

- **Injeção sempre por construtor**. Nada de `@Inject('TOKEN')` com string.
- Módulos ligam portas a adapters via `{ provide: AbstractClass, useExisting: ConcreteClass }`. A `ConcreteClass` é listada como provider primeiro.
- `@Global()` só para infraestrutura compartilhada (Prisma). Outros módulos exportam explicitamente.
- `CqrsModule.forRoot()` é importado em `AppModule` e em cada módulo de contexto de aplicação.
- `Logger` via `new Logger(ClassName.name)` como `private readonly logger`.

## CQRS

- Um arquivo por command: `<acao>-<entidade>.handler.ts` com `XxxCommand implements ICommand` + `XxxHandler implements ICommandHandler<XxxCommand, Result>`.
- Handler é classe, não função. Decorado com `@CommandHandler(XxxCommand)`.
- Resolvers nunca tocam repositórios. **Sempre** `commandBus.execute(...)`.
- Queries simples podem ler do Prisma direto no resolver (read-path não precisa passar por `QueryBus` neste projeto).

## Transações

- **Toda operação de escrita** passa por handler anotado `@Transactional()`.
- Adapters em infra usam `TransactionHost<TransactionalAdapterPrisma>` e acessam `this.txHost.tx`.
- **Não** chamar `$transaction` do Prisma diretamente — quebra o CLS.

## Eventos

- `DomainEvent.eventId` é reaproveitado em event store + outbox + envelope. **Não** gerar novo UUID no meio.
- `eventType === routingKey`. Se divergir, está errado.
- Mudança incompatível de payload → novo `EVENT_VERSION`. Alterações aditivas (campo opcional) → mantém versão.
- Payloads são JSON-friendly: strings, numbers, booleans, arrays, objects. **Nunca** `Date` cru — converter para ISO.
- `correlationId` gerado pelo publisher quando ausente; caso o evento nasça em resposta a outro evento, reencaminhar o `correlationId` original e preencher `causationId` com o `eventId` do evento causador.

## Prisma

- `schema.prisma` é a fonte da verdade. Migrations em `prisma/migrations/`.
- Geração em `generated/prisma/` (não editar). Import sempre via caminho relativo ao `generated/` (`../../../generated/prisma/...`).
- `InputJsonValue` é o tipo correto para campos `Json` em create/update.
- Enums replicados: `OrderStatus` existe tanto em domínio (`order-status.enum.ts`) quanto no Prisma. Mapper faz cast (`row.status as OrderStatus`).

## GraphQL

- Schema code-first (`autoSchemaFile`).
- `@Field()` obrigatório em todo campo exposto. Tipos escalares explícitos: `Int`, `Float`, `ID`, `GraphQLISODateTime`.
- `description:` em Mutations, Queries e nos campos não triviais.
- Enums Prisma registrados **uma única vez** via `registerEnumType`.
- Nunca expor `Id` ou `Cents` direto — serializar como `String`/`Int`.

## Nomenclatura

| Coisa | Padrão | Exemplo |
|---|---|---|
| Arquivo | kebab-case + sufixo | `order-created.event.ts` |
| Classe | PascalCase | `OrderCreatedEvent` |
| Função | camelCase | `buildOrderFromCreateInput` |
| Constante | UPPER_SNAKE_CASE | `ORDER_CREATED_ROUTING_KEY` |
| Campo privado | `_camelCase` | `_totalInCents` |
| Getter | `camelCase` (sem `get`) | `totalInCents` |
| Evento | `<Entidade><FatoPassado>Event` | `PaymentApprovedEvent` |
| Routing key | `<contexto>.<fato>` | `payment.approved` |
| Command | `<Acao><Entidade>Command` | `CreateOrderCommand` |
| Handler | `<Acao><Entidade>Handler` | `CreateOrderHandler` |
| Result | `<Acao-passado><Entidade>Result` ou `<ParticipioPassado><Entidade>` para ObjectType | `CreatedOrderResult` / `CreatedOrder` |
| Repositório (contrato) | `<Entidade>Repository` | `OrderRepository` |
| Repositório (adapter) | `<Entidade>PrismaRepository` | `OrderPrismaRepository` |

## Imports

- Paths absolutos via `src/...` quando cruzam camadas (`import { OrderRepository } from 'src/domain/repositories/order.repository'`). Relativos quando é dentro da mesma camada/contexto.
- **Nunca** importar de `dist/`, `generated/` diretamente em código de domínio ou aplicação — só `infrastructure/` toca `generated/prisma/` (com a exceção de `OrderStatus` reaproveitado em `application/order/dto/order.model.ts`).

## Estilo

- ESLint + Prettier (config do NestJS). `bun run lint` / `bun run --cwd repos/<serviço> format`.
- Aspas simples. Ponto e vírgula obrigatório. Trailing comma `all`.
- Comentários: **só** para intenção não óbvia, trade-offs, ou avisos. **Nunca** narrar o código. JSDoc permitido em contratos públicos (classes abstratas, tipos exportados).

## Anti-padrões proibidos

1. ❌ **Publicar direto no RabbitMQ a partir de um handler.** Sempre via outbox.
2. ❌ **Gerar UUID de `eventId` em mais de um lugar.** Só no construtor do `DomainEvent`.
3. ❌ **Aplicar `this.commit()` sem copiar antes.** Drena via `pullDomainEvents()`.
4. ❌ **Validação de invariante de domínio em factory/handler.** Ela pertence ao agregado.
5. ❌ **Throwing `BadRequestException` no domínio.** Domínio lança `Error`; factory/handler converte.
6. ❌ **Import de Prisma/Nest framework em `domain/`.** Primitivas vêm de `@tap/kernel/domain`; a única dependência de framework é o `AggregateRoot`, que o próprio kernel deriva de `@nestjs/cqrs`.
7. ❌ **Repositório retornando tipo do Prisma.** Sempre retornar agregado/primitivo de domínio.
8. ❌ **Esquecer `@Transactional()`** em handler que escreve.
9. ❌ **Usar `prisma.$transaction`** manualmente dentro de um handler que já está `@Transactional()`.
10. ❌ **Emitir evento fora do agregado.** Sempre `this.apply(new XxxEvent(...))` dentro do agregado.
11. ❌ **Retornar `number` cru para dinheiro.** Converter para `Cents` assim que possível.
12. ❌ **Guardar `Date` em payload.** Serializar para `occurredAt.toISOString()`.
13. ❌ **Copiar scaffolding do `@tap/kernel` para dentro de um serviço.** Outbox, event store, envelope, dedupe, RabbitMQ e VOs são importados. Arquivo novo em `src/**/@shared/` é sinal de duplicação.
14. ❌ **Consumir evento externo sem dedupe por `eventId`.** A entrega é at-least-once; sem `tryMarkProcessed` na mesma transação o efeito colateral duplica.
15. ❌ **Editar `repos/contracts/src/generated/**` à mão.** Altere o `.proto` e rode `bun run contracts:generate`.
