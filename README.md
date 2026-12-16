# tap-eda — Event-Driven E-commerce Platform

[![CI](https://github.com/lcsflrs/tap/actions/workflows/ci.yml/badge.svg)](https://github.com/lcsflrs/tap/actions/workflows/ci.yml)

A distributed, event-driven ordering platform built as a TypeScript monorepo. Independent services coordinate through RabbitMQ: an orchestrated saga drives each order through inventory reservation, payment and confirmation, and failures trigger compensation. A React client watches every step happen live over WebSocket.

It is a real-world-shaped system, not a toy: Domain-Driven Design, hexagonal architecture, CQRS, the Transactional Outbox pattern, idempotent consumers, gRPC contracts between services and a shared domain kernel, all checked by a CI pipeline.

## Highlights

- **Orchestrated saga with compensation.** The `order` service runs each order as a saga: reserve stock, charge payment, confirm stock. If payment fails, it releases the reservation and marks the order failed.
- **Transactional Outbox.** Every state change writes the aggregate, its domain events and an outbox row in one Postgres transaction. A worker relays the outbox to the broker, so no event is lost or published for a rolled-back change.
- **At-least-once delivery, exactly-once effects.** The same `eventId` travels from the domain event through the outbox to the broker message, and consumers record processed ids to drop redeliveries.
- **Idempotent commands and optimistic concurrency.** `createOrder` takes a client-generated idempotency key, so a retried request returns the same order. Aggregates carry a version that rejects concurrent writes.
- **Shared kernel instead of copy-paste.** `@tap/kernel` holds the domain building blocks (`AggregateRoot`, `Id`, `Cents`, ports), the event envelope and the Prisma/RabbitMQ adapters. Each service implements only its own context.
- **Typed contracts.** gRPC services are defined in Protobuf (`@tap/contracts`) with generated TypeScript clients, and CI fails if generated code drifts from the `.proto` files.
- **Architecture decisions on record.** Nine ADRs explain the trade-offs: why the saga is orchestrated rather than choreographed, why the gateway holds no domain logic, why some services are synchronous.

## Architecture

```mermaid
flowchart LR
    web[webclient<br/>React + Vite]
    gw[api-gateway<br/>GraphQL BFF]
    rt[realtime<br/>WebSocket fan-out]
    order[order<br/>saga orchestrator]
    inv[inventory]
    pay[payment]
    auth[auth<br/>identity]
    partner[partner<br/>operations & bars]
    mq{{RabbitMQ<br/>tap-eda.events}}
    db[(Postgres<br/>schema per service)]

    web -- GraphQL --> gw
    web -- subscriptions --> rt
    gw -- gRPC --> order
    gw -- gRPC --> auth
    gw -- gRPC --> pay
    order <-- events --> mq
    inv <-- events --> mq
    pay <-- events --> mq
    mq -- events --> rt
    order --- db
    inv --- db
    pay --- db
    auth --- db
    partner --- db
```

The client never talks to a domain service directly. The `api-gateway` is a pure Backend-for-Frontend: it exposes GraphQL and forwards each call over gRPC, with no database, broker or business rules of its own. All business logic, persistence and event publishing live in the domain services, which communicate asynchronously through a single topic exchange.

### Services

| Service | Role | Style |
|---------|------|-------|
| `api-gateway` | GraphQL BFF for the web client; delegates to `order`, `auth` and `payment` over gRPC | Stateless |
| `order` | Owns orders and orchestrates the saga; emits `order.*` commands and facts | Event-driven write model |
| `inventory` | Reserves, confirms and releases stock in response to saga commands | Event-driven write model |
| `payment` | Processes saga payments; also exposes a synchronous wallet (saved cards, payment preference) | Hybrid |
| `auth` | Identity: email one-time passwords and Google sign-in, issuing JWTs | Synchronous (gRPC) |
| `partner` | Venue operations, bars and staff rosters (in progress) | Hybrid |
| `realtime` | Fans broker events out to clients as GraphQL subscriptions over WebSocket | Read-only consumer |
| `webclient` | React storefront (catalog, cart, checkout) and a live monitor of the event flow | Frontend |
| `kernel` | Shared DDD/EDA scaffolding (`@tap/kernel`) | Library |
| `contracts` | Protobuf definitions and generated gRPC clients (`@tap/contracts`) | Library |

## The order saga

```mermaid
sequenceDiagram
    participant O as order
    participant I as inventory
    participant P as payment
    O->>O: order.created (PROCESSING)
    O->>I: order.inventory-reservation-requested
    I-->>O: inventory.reserved
    O->>P: order.payment-requested
    alt payment approved
        P-->>O: payment.approved
        O->>I: order.inventory-confirmation-requested
        I-->>O: inventory.confirmed
        O->>O: order.completed (COMPLETED)
    else payment failed
        P-->>O: payment.failed
        O->>I: order.inventory-release-requested
        I-->>O: inventory.released
        O->>O: order.failed (FAILED)
    end
```

If the reservation itself fails, `inventory.failed` takes the order straight to `order.failed`. Every event in one order's flow shares a `correlationId`, and each event's `causationId` points to the event that caused it, so the whole timeline can be reconstructed.

All events use one envelope:

```json
{
  "eventId": "uuid",
  "eventType": "order.created",
  "eventVersion": 1,
  "occurredAt": "2026-04-18T12:00:00Z",
  "producer": "order-service",
  "correlationId": "uuid-of-the-flow",
  "causationId": "uuid-of-the-causing-event",
  "payload": { "orderId": "123", "items": [{ "productId": "p1", "quantity": 2 }] }
}
```

Routing keys follow `<context>.<past-tense-fact>`. The full catalogue is in [`docs/servicos-e-eventos.md`](docs/servicos-e-eventos.md).

## Inside a write-model service

`order`, `payment`, `inventory` and `partner` share one layered structure:

```
src/
├── domain/          # aggregates, value objects, domain events — no framework or I/O imports
├── application/     # CQRS command/query handlers, event consumers
└── infrastructure/  # Prisma repositories, RabbitMQ consumers, gRPC/GraphQL adapters
```

- Ports are abstract classes used as DI tokens; adapters bind to them in the infrastructure module.
- Every write handler is `@Transactional()`, so the repository, event store and outbox share one Prisma transaction propagated through `nestjs-cls`.
- Application code never publishes to the broker. It goes through a `DomainEventPublisher`, and the outbox worker is the only component that talks to RabbitMQ on the write path.
- Money is `Cents` and identifiers are `Id`; raw numbers and strings exist only at the edges.

## Tech stack

| Area | Technology |
|------|------------|
| Language | TypeScript (strict) |
| Runtime and tooling | Bun workspaces, Node.js |
| Backend framework | NestJS 11 with `@nestjs/cqrs` |
| APIs | GraphQL (Apollo, code-first), gRPC with Protobuf (`ts-proto`) |
| Messaging | RabbitMQ (topic exchange, `amqp-connection-manager`) |
| Persistence | PostgreSQL with Prisma 7, one schema per service |
| Frontend | React 19, Vite, Apollo Client, `graphql-ws`, Tailwind CSS |
| Quality | ESLint 9, Prettier 3, `bun test`, GitHub Actions |
| Local infrastructure | Docker Compose |

## Running locally

**Prerequisites:** Docker and [Bun](https://bun.sh).

```bash
bun install               # installs every workspace from the single root lockfile
bun run prisma:generate   # generates the Prisma clients
# copy .env.example to .env in each service under repos/
bun run dev:up            # starts Postgres and RabbitMQ with Docker Compose
bun run db:migrate        # applies every service's migrations
bun run dev:all           # starts all services with hot reload
```

Open the web client at http://localhost:5173 and place an order. The payment and inventory services simulate realistic failure rates (about 20% of payments and 15% of reservations fail), so repeated orders exercise both the happy path and the compensation path.

### Local ports

| Service | Port |
|---------|------|
| webclient | 5173 |
| api-gateway (GraphQL) | 4001 |
| order (GraphQL / gRPC) | 4002 / 50052 |
| payment (GraphQL / gRPC) | 4003 / 50054 |
| inventory (GraphQL) | 4004 |
| realtime (GraphQL subscriptions) | 4005 |
| auth (HTTP / gRPC) | 4006 / 50053 |
| partner (HTTP / gRPC) | 4007 / 50055 |
| Postgres | 5432 |
| RabbitMQ (AMQP / management UI) | 5672 / 15672 |

## Quality gates

CI runs on every push to `main` and on every pull request, and the same commands run locally from the repository root:

```bash
bun run contracts:verify   # generated gRPC code matches the .proto files
bun run lint
bun run typecheck
bun run prisma:validate
bun run format:check
bun run build
bun run test
```

## Documentation

The detailed documentation is written in Portuguese.

- [Architecture decision records](docs/adr/README.md): the reasoning behind each major trade-off.
- [Write-model patterns](repos/order/docs/README.md): layers, events, outbox, conventions and step-by-step recipes.
- [Adding a new participant service](docs/recipes/novo-servico-participante.md).
- [`AGENTS.md`](AGENTS.md): the rules AI coding agents follow in this repository.

## Roadmap

- Retries with dead-letter queues and a failure screen for manual reprocessing
- Event versioning
- Partner operations and bars (in progress), followed by event ticketing
- Container images per service, health probes and a Kubernetes deployment
