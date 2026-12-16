# ADR-004 — Kernel compartilhado (`@tap/kernel`)

**Status:** Aceito

## Contexto

Antes da US-07, `order`, `payment` e `inventory` tinham 18 arquivos byte-idênticos (outbox worker, envelope, VOs, adapters Prisma/RabbitMQ) e 4 que já haviam divergido. Cada correção de bug ou melhoria precisava ser replicada três vezes, com risco de drift.

## Decisão

Extrair scaffolding EDA compartilhado no pacote workspace `@tap/kernel` (`repos/kernel/`):

- **Domain:** `Id`, `Cents`, `AggregateRoot`, `DomainEvent`, portas (`Outbox`, `DomainEventStore`, `ProcessedInboundEventRepository`).
- **Application:** `DomainEventPublisher`, `DomainEventEnvelope`.
- **Infrastructure:** adapters Prisma (event store, outbox, processed-inbound), RabbitMQ, outbox worker, filtros.

Serviços importam de `@tap/kernel/domain`, `@tap/kernel/application` e `@tap/kernel/infrastructure`. Código específico de contexto (agregados, routing keys, handlers, mappers) permanece no serviço.

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|-------------|------------------------|
| Manter cópias por serviço | 3× manutenção; drift já ocorreu |
| Publicar kernel como pacote npm externo | Overhead de versionamento sem benefício neste monorepo |
| Copiar do `order` ao criar novo serviço | Reintroduz drift; US-10 migra regras para "importe o kernel" |

## Consequências

- **Positivas:** consistência garantida; uma correção beneficia todos os write-models; alinhado com deploy em lockstep e time único.
- **Negativas:** acoplamento de evolução — mudança breaking no kernel exige atualizar todos os consumidores; não adequado se serviços passarem a ter ciclos de release independentes.
- **Gatilho de revisão:** quando serviços tiverem deploy independente ou times separados, reavaliar versionamento do kernel ou voltar a adapters locais com contrato estável.
