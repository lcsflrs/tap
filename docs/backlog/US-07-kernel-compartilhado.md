# US-07 — Extrair `@tap/kernel` (fonte única do scaffolding EDA)

**Tier:** 2 (fonte única de verdade)
**Tipo:** Refatoração estrutural
**Depende de:** US-01 (remover debug do `PrismaService`), US-03 (import de `bun` no `id.ts`), US-04 (workspace)
**Bloqueia:** US-10, e reduz o custo de US-11, US-12, US-13, US-14, US-15 de 3 edições para 1

---

## História

> Como **agente desenvolvendo uma feature num serviço de write-model**,
> quero **importar o scaffolding de EDA de um pacote único em vez de copiá-lo de outro serviço**,
> para que **eu implemente apenas o domínio da feature, sem poder introduzir uma variação acidental do padrão**.

---

## Contexto e evidência

Medição feita no estado atual do `main` (comparação byte a byte entre `order`, `payment` e `inventory`):

**18 arquivos são byte-idênticos nos três serviços:**

```
application/@shared/domain-event.envelope.ts
application/@shared/domain-event.publisher.ts
domain/@shared/aggregate-root.ts
domain/@shared/cents.ts
domain/@shared/entity.ts
domain/@shared/to-json.ts
domain/@shared/value-object.ts
domain/events/domain-event.ts
domain/events/domain-event.store.ts
domain/outbox/outbox.ts
infrastructure/filters/all-exceptions.filter.ts
infrastructure/outbox/outbox-worker.service.ts
infrastructure/outbox/outbox.module.ts
infrastructure/outbox/prisma-outbox.ts
infrastructure/prisma/prisma.module.ts
infrastructure/processed-inbound/prisma-processed-inbound-event.repository.ts
infrastructure/rabbitmq/rabbitmq.module.ts
infrastructure/rabbitmq/rabbitmq.service.ts
```

**4 arquivos deveriam ser idênticos e já divergiram** — é a evidência de que o padrão por cópia está se degradando:

| Arquivo | Natureza da divergência | Tratamento |
|---|---|---|
| `domain/@shared/id.ts` | inventory adiciona `Id.generate()` usando `randomUUIDv7` importado de `bun`; order e payment não têm o método | Unificar no kernel com `Id.generate()` sem dependência de runtime Bun (resolvido em US-03) |
| `infrastructure/prisma/prisma.service.ts` | order tem código de debug e não passa `schema` ao `PrismaPg`; payment e inventory passam | Unificar adotando a versão de payment/inventory (após US-01) |
| `domain/processed-inbound/processed-inbound-event.repository.ts` | apenas JSDoc presente em order e ausente nos outros | Unificar |
| `infrastructure/events/prisma-domain-event.store.ts` | difere só no delegate Prisma (`orderDomainEvent` / `paymentDomainEvent` / `inventoryDomainEvent`) | Generalizar via injeção do delegate ou de um token de configuração |

O problema que isto resolve é específico do seu objetivo: instruir um agente a "seguir o padrão do order" produz uma quarta cópia levemente diferente. Não haver o que copiar, não.

---

## Escopo

### Dentro

1. Criar `repos/kernel` (`@tap/kernel`) como membro do workspace.
2. Mover os 18 arquivos idênticos + os 4 unificados para o kernel, organizados em subcaminhos de export que preservem a separação de camadas:
   - `@tap/kernel/domain` — `AggregateRoot`, `Entity`, `ValueObject`, `Id`, `Cents`, `ToJSON`, `DomainEvent`, e as portas (`DomainEventStore`, `Outbox`, `ProcessedInboundEventRepository`).
   - `@tap/kernel/application` — envelope (`buildDomainEventEnvelope`, `parseDomainEventEnvelope`, tipos) e `DomainEventPublisher`.
   - `@tap/kernel/infrastructure` — `OutboxWorkerService`, `OutboxModule`, `PrismaOutbox`, `PrismaService`/`PrismaModule`, `PrismaProcessedInboundEventRepository`, `PrismaDomainEventStore` (generalizado), `RabbitmqService`/`RabbitmqModule`, `AllExceptionsFilter`.
3. Substituir os arquivos nos três serviços por imports do kernel; deletar as cópias.
4. Preservar a regra de pureza do domínio: nada em `@tap/kernel/domain` pode importar Nest (exceto `AggregateRoot` de `@nestjs/cqrs`, a exceção canônica já documentada), Prisma ou RabbitMQ.
5. Migrar o `realtime`, que hoje mantém um subconjunto do `parseDomainEventEnvelope` e um fork do `rabbitmq.service.ts` (consume-only), para consumir do kernel o que for compatível.
6. Adicionar ao kernel os testes que hoje vivem duplicados: `outbox-worker.service.spec.ts` existe em order e inventory com o mesmo conteúdo — passa a existir uma vez.

### Fora — deliberadamente **não** entram no kernel

- Agregados, entidades de domínio, enums de domínio, handlers CQRS, consumers.
- `domain/events/routing-keys.ts` — cada serviço declara as chaves que conhece. Centralizar isto recriaria o acoplamento que o EDA existe para evitar.
- Os `*.event.ts` / `*.payload.ts` específicos de contexto.
- `@core/main.ts`, `app.module.ts`, `health.resolver.ts` — variam por serviço (porta, nome, gRPC no order).

---

## Critérios de aceite

1. Não existe mais nenhum arquivo byte-idêntico entre `repos/order/src`, `repos/payment/src` e `repos/inventory/src`. Verificável com o mesmo diff que produziu a lista acima.
2. Nenhum arquivo sob `repos/kernel/src/domain/` importa `@nestjs/common`, `@prisma/*`, `amqplib` ou `amqp-connection-manager`.
3. Os três serviços buildam, e `bun run test` da raiz passa.
4. O `outbox-worker.service.spec.ts` existe uma única vez, no kernel, e cobre os mesmos cenários de hoje (happy path, falha de publish, retry pós-publish, guarda de concorrência, drain de shutdown, worker desabilitado).
5. O fluxo completo da saga continua funcionando ponta a ponta no ambiente da US-06: pedido criado chega a `COMPLETED`; falha de payment gera compensação e `FAILED` com `failurePhase=PAYMENT`.
6. `Id.generate()` existe uma vez, sem dependência do runtime Bun, e o inventory continua funcionando.
7. `repos/kernel` tem README curto explicando o que entra e o que não entra no pacote.

---

## Notas técnicas

- **Risco técnico central — build cross-package.** `@tap/contracts` hoje aponta `main`/`types` direto para `src/*.ts`, sem build. Isso é tolerável para tipos puros, mas o kernel contém **classes com decorators Nest** (`@Injectable`), que precisam de `emitDecoratorMetadata`. Duas opções, a decidir no plano de execução:
  - **(a)** Kernel compilado com `tsc` para `dist/`, com `main`/`types` apontando para lá e um script `build` que o CI executa antes dos serviços. Mais previsível.
  - **(b)** Kernel consumido como fonte, com `tsconfig` paths e inclusão no `tsconfig.build.json` de cada serviço. Menos cerimônia, mas o `nest build` de cada serviço passa a compilar o kernel N vezes e o comportamento de decorators cross-package precisa ser validado.
  Recomendação: **(a)**, e deixar a ordem de build explícita no script agregador da raiz (US-04, escopo item 8).
- **`PrismaService` no kernel** precisa receber a `connectionString` e o `schema` por configuração, não ler `process.env` diretamente, para não fixar o formato de env no pacote compartilhado. Isso prepara o terreno para a US-15 (validação de env).
- **`PrismaDomainEventStore` generalizado**: o único ponto variável é o nome do delegate. Injetar o delegate (ou um token com o nome) é suficiente; não vale introduzir uma abstração maior.
- **Trade-off aceito e a registrar como ADR (US-09):** um kernel compartilhado acopla a evolução dos três serviços. Num monorepo com deploy em lockstep e um único time, o custo é baixo perto do ganho em consistência. Se algum dia os serviços forem versionados independentemente, esta decisão precisa ser revisitada.
- Executar em **PR único**, não incremental: um estado intermediário com metade dos serviços migrados é o pior dos mundos para um agente que leia o código como referência.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Decorators/DI do Nest se comportando diferente através da fronteira de pacote | Validar cedo com um spike do `OutboxModule` antes de mover o resto |
| Regressão silenciosa na saga | Critério 5 exige verificação ponta a ponta; idealmente fazer esta US **depois** da US-06 |
| Kernel virar depósito de tudo | A seção "Fora" é normativa; o README do pacote (critério 7) deve repeti-la |
| Perda de histórico dos arquivos movidos | Usar `git mv` onde possível |
