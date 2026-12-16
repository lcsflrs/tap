# 03 — Camada de Domínio

> Regra geral: o `domain/` é **puro**. Nenhuma decoração do Nest, nenhum import de `application/` ou `infrastructure/`. A única concessão é herdar de `@nestjs/cqrs` no `AggregateRoot` base para obter `apply`/`getUncommittedEvents`.

## Primitivas em `domain/@shared/`

### `ValueObject` interface

```1:3:repos/kernel/src/domain/@shared/value-object.ts
export interface ValueObject {
  equals(other: this): boolean;
}
```

Todo value object implementa `equals`. Valores são imutáveis (campos `private readonly`). Operações retornam **novos** objetos (ver `Cents.add`).

### `Id`

- `Id` é value object que encapsula `string`. Sempre validado no construtor (`!empty`).
- **Nunca** passar `string` crua entre camadas do domínio. Converter na fronteira (factory/DTO/mapper).

### `Cents`

- Value object para dinheiro em centavos (inteiro).
- Operações: `add`, `subtract`, `equals`. Aritmética sempre por esse VO — `number` cru é proibido para dinheiro.

### `Entity` interface

```1:5:repos/kernel/src/domain/@shared/entity.ts
import { Id } from './id';

export interface Entity {
  id: Id;
}
```

Entidades têm identidade (`id`). Value Objects não.

### `AggregateRoot`

```1:15:repos/kernel/src/domain/@shared/aggregate-root.ts
import { AggregateRoot as AggregateRootNest } from '@nestjs/cqrs';
import { Entity } from './entity';
import { Id } from './id';

export abstract class AggregateRoot
  extends AggregateRootNest
  implements Entity
{
  id: Id;

  constructor(id: Id) {
    super();
    this.id = id;
  }
}
```

- Herda de `@nestjs/cqrs` para obter `apply(event)`, `getUncommittedEvents()`, `commit()`.
- Todo agregado herda desta classe — **nunca** importar `AggregateRoot` do `@nestjs/cqrs` direto.

### `ToJSON<T>`

Utilitário para inferir o shape serializado de um objeto com `toJSON()`:

```1:1:repos/kernel/src/domain/@shared/to-json.ts
export type ToJSON<T> = T extends { toJSON(): infer R } ? R : never;
```

Usado em `Order.fromJSON(json: ToJSON<Order>)` para garantir contrato ida/volta.

## Agregados (`domain/model/`)

### Regras

1. **Construtor `private` ou `public` sem lógica** (usado internamente e por `fromJSON`). A construção "válida" passa por um factory method estático.
2. **Dois factory methods esperados:**
   - `static create(...)` — valida invariantes e **emite** o(s) `DomainEvent` de criação via `this.apply(...)`.
   - `static fromJSON(json)` — reidrata o agregado a partir de dados persistidos. **Não emite eventos.**
3. **Invariantes checadas em `create`** lançam `Error` com mensagem descritiva. A conversão para HTTP/GraphQL é feita na camada de aplicação (factory/handler traduz para `BadRequestException`).
4. **Getters expõem o mínimo necessário.** Campos ficam `private readonly` com prefixo `_`.
5. **`toJSON()` define o contrato serializado** (usado pelo mapper Prisma e pelo `fromJSON`).
6. **Eventos pendentes são drenados por `pullDomainEvents()`**, não diretamente por `getUncommittedEvents()`. O método deve copiar o array antes de `commit()` — `getUncommittedEvents()` retorna a referência interna.

```87:98:repos/order/src/domain/model/order.aggregate.ts
  /**
   * Retorna e limpa os eventos não comitados (padrão Nest CQRS).
   *
   * Importante: `getUncommittedEvents()` devolve a referência ao array interno;
   * `commit()` esvazia esse array. É preciso copiar antes do `commit`, senão o
   * retorno fica vazio.
   */
  pullDomainEvents(): DomainEvent[] {
    const events = [...this.getUncommittedEvents()] as DomainEvent[];
    this.commit();
    return events;
  }
```

### Entidades internas

- Ficam em `domain/model/<aggregate>-<entity>.entity.ts`.
- Só o agregado raiz é ponto de entrada público; entidades internas são acessadas **via** o agregado.
- `OrderItem` é tecnicamente um `ValueObject` neste codebase (`implements ValueObject`) porque não tem identidade própria — é uma opção local, siga o padrão do caso.

### Enums de domínio

- `domain/model/<nome>-status.enum.ts` com valores em UPPER_SNAKE_CASE e valor string igual ao nome (`PENDING = 'PENDING'`).
- **Deve espelhar** o enum do Prisma (`prisma/schema.prisma`). O mapper faz o cast.

## Eventos de domínio (`domain/events/`)

### Classe base

```1:25:repos/kernel/src/domain/events/domain-event.ts
import { randomUUID } from 'node:crypto';

/**
 * Fato de domínio ocorrido em um agregado.
 *
 * Mantém apenas informações de domínio (identificador de evento, quando
 * ocorreu, em qual agregado e qual é o payload serializável).
 * Metadados de integração (`correlationId`, `producer`, etc.) vivem no
 * envelope montado pela camada de aplicação ao publicar/enfileirar.
 */
export abstract class DomainEvent<TPayload extends object = object> {
  readonly eventId: string;
  readonly occurredAt: Date;

  constructor() {
    this.eventId = randomUUID();
    this.occurredAt = new Date();
  }

  abstract get eventType(): string;
  abstract get eventVersion(): number;
  abstract get aggregateType(): string;
  abstract get aggregateId(): string;
  abstract toPayload(): TPayload;
}
```

### Regras

1. Todo evento estende `DomainEvent<Payload>`.
2. `EVENT_TYPE` é `static readonly` e **igual à routing key** exportada em `domain/events/routing-keys.ts`.
3. `EVENT_VERSION` começa em `1` e só incrementa quando o shape do `payload` muda de forma incompatível.
4. `aggregateType` retorna string literal do agregado (`'Order'`, `'Payment'`, ...).
5. `aggregateId` retorna `this.<id>.toJSON()` (string).
6. `toPayload()` retorna um objeto serializável (tipo definido em `*.payload.ts`). **Nunca** retornar instâncias de `Id`/`Cents` — sempre valores primitivos.
7. O **`eventId` gerado aqui é reaproveitado** como id na tabela do event store e como `eventId` do envelope de integração (ver `domain-event.publisher.ts`).
8. Metadados de integração (correlationId, producer, causation) **não** ficam no evento — ficam no envelope.

### Routing keys

- Arquivo único: `domain/events/routing-keys.ts`.
- Formato: `<contexto>.<fato-no-passado>` — ex.: `order.created`, `payment.approved`.
- Exportar `export const X_ROUTING_KEY = 'x.y'`.

### Payloads

- Tipos pure `type` em `domain/events/<evento>.payload.ts`.
- Apenas primitivos e objetos simples. Campos em camelCase. IDs como `string` (para UUID) ou `number` quando a semântica é numérica (ver `customerId: number`).

## Contratos de Repositório (`domain/repositories/`)

- Classe `abstract` (não `interface`), para servir como token de injeção no Nest.
- Métodos retornam agregados ou primitivos de domínio. **Nunca** retornam tipos do Prisma.

```1:7:repos/order/src/domain/repositories/order.repository.ts
import { Id } from '../@shared/id';
import { Order } from '../model/order.aggregate';

export abstract class OrderRepository {
  abstract save(order: Order): Promise<{ createdAt: Date }>;
  abstract findById(id: Id): Promise<Order | null>;
}
```

## Contratos de Outbox e Event Store (`domain/outbox/`, `domain/events/`)

Ambos seguem o mesmo padrão: classe `abstract` declarando o contrato; input como `type` exportado; implementações em `infrastructure/`.

- `Outbox.enqueue(input)` — enfileira o envelope na mesma transação.
- `DomainEventStore.append(input)` / `.nextVersion(aggregateType, aggregateId)` — stream append-only.

A unicidade por agregado é garantida por constraint `(aggregateType, aggregateId, aggregateVersion)` no banco, **não** no código. Schemas legados com um único tipo de aggregate podem manter a constraint equivalente `(aggregateId, aggregateVersion)`.
