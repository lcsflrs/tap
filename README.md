# EDA Playground — Simulador de Serviços Distribuídos em Tempo Real

[![CI](https://github.com/lcsflrs/tap/actions/workflows/ci.yml/badge.svg)](https://github.com/lcsflrs/tap/actions/workflows/ci.yml)

Um simulador de processamento distribuído em tempo real, composto por múltiplos serviços independentes que se comunicam via fila e expõem seu comportamento em tempo real para um cliente web via WebSocket.

O webclient exibe:

- quais eventos foram publicados
- qual serviço consumiu
- quanto tempo levou
- qual foi o resultado
- o encadeamento entre eventos
- atualizações em tempo real via WebSocket

Isso te ensina:

- comunicação assíncrona
- producer/consumer
- pub/sub
- retries
- dead letter
- correlation id
- event contracts
- idempotência
- rastreabilidade
- tempo real no frontend

---

## Sumário

1. [Objetivo do projeto](#1-objetivo-do-projeto)
2. [Tema do domínio](#2-tema-do-domínio)
3. [Escopo do MVP](#3-escopo-do-mvp)
4. [Requisitos funcionais](#4-requisitos-funcionais)
5. [Requisitos não funcionais](#5-requisitos-não-funcionais)
6. [Modelo de eventos](#6-modelo-de-eventos)
7. [Eventos do sistema](#7-eventos-do-sistema)
8. [Persistência](#8-persistência)
9. [Webclient](#9-webclient)
10. [Regras de negócio simuladas](#10-regras-de-negócio-simuladas)
11. [Requisitos técnicos de aprendizado](#11-requisitos-técnicos-de-aprendizado)
12. [Escopo por fases](#12-escopo-por-fases)
13. [Decisões arquiteturais](#13-decisões-arquiteturais)
14. [Critérios de sucesso](#14-critérios-de-sucesso)
15. [Stack sugerida](#15-stack-sugerida)

---

## 1. Objetivo do projeto

### Objetivo principal

Construir um sistema distribuído local onde múltiplos serviços trocam mensagens por uma fila, processam tarefas de forma assíncrona, e expõem seu estado em tempo real para um cliente web via WebSocket.

### Objetivos de aprendizado

Você quer sair desse projeto sabendo:

- modelar eventos
- publicar e consumir mensagens
- separar responsabilidades entre serviços
- lidar com falhas e reprocessamento
- acompanhar fluxo assíncrono ponta a ponta
- exibir eventos em tempo real no frontend
- entender os desafios práticos de uma arquitetura orientada a eventos

---

## 2. Tema do domínio

Para estudo, o domínio precisa ser simples, mas com fluxo suficiente para justificar eventos.

> **Opção recomendada:** sistema de processamento de pedidos

### Fluxo (SAGA orquestrada pelo `order`)

1. Usuário cria pedido no webclient
2. `order` persiste o pedido (`PROCESSING`) e publica `order.created`
3. Orquestrador emite `order.inventory-reservation-requested` → `inventory` reserva e publica `inventory.reserved` ou `inventory.failed`
4. Em sucesso, orquestrador emite `order.payment-requested` → `payment` publica `payment.approved` ou `payment.failed`
5. Em sucesso, orquestrador emite `order.inventory-confirmation-requested` → `inventory` confirma e publica `inventory.confirmed`
6. Orquestrador marca pedido `COMPLETED` e publica `order.completed`
7. **Compensação:** se pagamento falhar → `order.inventory-release-requested` → `inventory.released` → `order.failed`
8. WebSocket atualiza a UI em tempo real com a linha do tempo por `correlationId`

Esse fluxo é ótimo porque te ensina:

- encadeamento
- sucesso e falha
- múltiplos consumidores
- saga simples
- rastreamento por `correlationId`

---

## 3. Escopo do MVP

### Serviços do MVP

#### 1. API Gateway (BFF)

Responsável por:

- receber requisições GraphQL do frontend
- delegar `createOrder`, `orderById` e `eventTimeline` ao `order` via gRPC
- **não** publica eventos nem acessa banco ou broker diretamente

#### 2. Order Service (orquestrador)

Responsável por:

- persistir pedido e conduzir a saga (Reserve → Pay → Confirm)
- publicar comandos `order.*-requested` e fatos `order.completed` / `order.failed`
- manter `OrderStatus` (`PROCESSING` → `COMPLETED` | `FAILED`)
- expor gRPC (`:50052`) para o BFF e GraphQL (`:4002`) para health poll e debug local

#### 3. Payment Service

Responsável por:

- consumir `order.payment-requested`
- simular processamento de pagamento (~80% aprovação)
- publicar `payment.approved` ou `payment.failed`

#### 4. Inventory Service

Responsável por:

- consumir `order.inventory-reservation-requested`, `order.inventory-confirmation-requested` e `order.inventory-release-requested`
- simular reserva, confirmação e liberação de estoque (~85% sucesso na reserva)
- publicar `inventory.reserved`, `inventory.confirmed`, `inventory.released` ou `inventory.failed`

#### 5. Realtime Service

Responsável por:

- manter conexões WebSocket com o frontend
- transmitir em tempo real os eventos processados (fan-out read-only do broker)
- fazer health poll dos demais serviços e expor `servicesHealth`

#### 6. Web Client

Responsável por:

- criar pedidos
- listar pedidos
- mostrar timeline dos eventos
- mostrar serviços ativos
- mostrar status do fluxo em tempo real

### Roadmap (não implementado)

- **notification** — consumir eventos e gerar notificações
- **shipping** — criar entrega após confirmação de estoque

---

## 4. Requisitos funcionais

| ID    | Nome                       | Descrição                                                                                                        |
|-------|----------------------------|------------------------------------------------------------------------------------------------------------------|
| RF01  | Criar pedido               | O sistema deve permitir que o usuário crie um pedido pelo frontend.                                              |
| RF02  | Publicar evento inicial    | Ao criar um pedido, o sistema deve publicar um evento `order.created`.                                           |
| RF03  | Processar pagamento        | O serviço de pagamento deve consumir `order.payment-requested` e publicar `payment.approved` ou `payment.failed`. |
| RF04  | Processar estoque          | O serviço de estoque deve consumir `order.inventory-*-requested` e reservar, confirmar ou liberar estoque.        |
| RF05  | Atualização em tempo real  | O frontend deve receber atualizações em tempo real via WebSocket sobre o andamento do pedido.                    |
| RF06  | Visualizar timeline        | O usuário deve conseguir visualizar a sequência de eventos de cada pedido.                                       |
| RF07  | Visualizar falhas          | O sistema deve exibir quando um fluxo falhar em alguma etapa.                                                    |
| RF08  | Reprocessar manualmente    | O sistema deve permitir reprocessar um evento com falha, ao menos de forma manual no MVP avançado.               |

---

## 5. Requisitos não funcionais

| ID     | Nome                      | Descrição                                                                                                     |
|--------|---------------------------|---------------------------------------------------------------------------------------------------------------|
| RNF01  | Serviços independentes    | Cada serviço deve poder ser iniciado e parado independentemente.                                              |
| RNF02  | Comunicação assíncrona    | A comunicação principal entre serviços deve ocorrer via fila/message broker.                                  |
| RNF03  | Contratos explícitos      | Os eventos devem seguir contratos bem definidos.                                                              |
| RNF04  | Rastreabilidade           | Todo evento deve conter identificadores para rastrear o fluxo completo.                                       |
| RNF05  | Observabilidade mínima    | O sistema deve permitir identificar: quem publicou, quem consumiu, quando ocorreu e o resultado.              |
| RNF06  | Resiliência básica        | O sistema deve tratar falhas de consumo com retry simples e DLQ em fase posterior.                            |
| RNF07  | Idempotência básica       | Consumidores devem evitar efeitos duplicados quando receberem o mesmo evento mais de uma vez.                 |
| RNF08  | Ambiente local simples    | O projeto deve rodar localmente com Docker Compose.                                                           |

---

## 6. Modelo de eventos

```json
{
  "eventId": "uuid",
  "eventType": "order.created",
  "eventVersion": 1,
  "occurredAt": "2026-04-18T12:00:00Z",
  "producer": "order-service",
  "correlationId": "uuid-do-fluxo",
  "causationId": "uuid-do-evento-que-originou",
  "payload": {
    "orderId": "123",
    "customerId": "456",
    "items": [
      { "productId": "p1", "quantity": 2 }
    ]
  },
  "metadata": {
    "traceId": "abc",
    "environment": "local"
  }
}
```

### Campos obrigatórios

Todo evento deve ter:

- `eventId`
- `eventType`
- `eventVersion`
- `occurredAt`
- `producer`
- `correlationId`
- `causationId` _(opcional no primeiro evento)_
- `payload`

---

## 7. Eventos do sistema

### Implementados (saga orquestrada)

Catálogo completo em [`docs/servicos-e-eventos.md`](docs/servicos-e-eventos.md).

**Happy path:** `order.created` → `order.inventory-reservation-requested` → `inventory.reserved` → `order.payment-requested` → `payment.approved` → `order.inventory-confirmation-requested` → `inventory.confirmed` → `order.completed`

**Falha inventory:** `inventory.failed` → `order.failed`

**Falha payment (compensação):** `payment.failed` → `order.inventory-release-requested` → `inventory.released` → `order.failed`

### Roadmap (não implementado)

- `shipment.created` / `shipment.failed`
- `notification.sent` / `notification.failed`

### Eventos técnicos opcionais

- `message.retry.requested`
- `message.sent.to.dlq`
- `service.processing.started`
- `service.processing.completed`

> Esses técnicos ajudam na visualização, mas não comece por eles.

---

## 8. Persistência

### Recomendação

**Sugestão prática** — banco compartilhado com tabelas separadas por contexto:

- `orders`
- `event_log`
- `notifications`
- `dead_letters`

Ou, se quiser aproximar de microserviços de verdade:

- cada serviço com seu próprio banco SQLite/Postgres local

Para começar, sugere-se:

- um Postgres
- tabelas separadas por contexto
- broker separado

> O mais importante aqui não é a pureza arquitetural, é aprender os mecanismos.

---

## 9. Webclient

Esse frontend não deve ser só "bonitinho". Ele é uma ferramenta de estudo.

### Tela 1 — Dashboard dos serviços

- nome do serviço
- status online/offline
- quantidade de mensagens processadas
- quantidade de falhas
- último evento consumido

### Tela 2 — Lista de pedidos

- id do pedido
- status atual
- etapa atual
- horário de criação

### Tela 3 — Timeline do pedido

Mostrar em ordem: evento, serviço responsável, timestamp, status e payload resumido.

```
order.created                          — order-service
order.inventory-reservation-requested — order-service
inventory.reserved                     — inventory-service
order.payment-requested                — order-service
payment.approved                       — payment-service
order.inventory-confirmation-requested — order-service
inventory.confirmed                    — inventory-service
order.completed                        — order-service
```

### Tela 4 — Eventos globais em tempo real

Um feed vivo de eventos chegando.

### Tela 5 — Falhas / DLQ

- evento original
- erro
- serviço que falhou
- quantidade de tentativas
- botão de reprocessar

---

## 10. Regras de negócio simuladas

### Pagamento

- 80% de chance de sucesso
- 20% de falha

### Estoque

- alguns produtos têm estoque limitado
- pode falhar por indisponibilidade (~15% na reserva)

> Essas falhas simuladas são importantes para você estudar comportamento assíncrono real.

### Roadmap (não implementado)

- **Entrega** — só criaria entrega se estoque confirmado; falha aleatória rara
- **Notificação** — receberia eventos importantes e salvaria histórico

---

## 11. Requisitos técnicos de aprendizado

| ID    | Nome                        | Descrição                                                                                                          |
|-------|-----------------------------|--------------------------------------------------------------------------------------------------------------------|
| RT01  | Broker local                | O sistema deve usar um message broker local executado em container.                                                |
| RT02  | Consumidores independentes  | Cada serviço deve ter seu próprio consumidor.                                                                      |
| RT03  | Producer explícito          | Cada serviço deve publicar eventos explicitamente ao concluir seu trabalho.                                        |
| RT04  | WebSocket em tempo real     | O frontend deve receber eventos em tempo real sem polling.                                                         |
| RT05  | Correlation tracking        | Todos os eventos de um mesmo fluxo devem compartilhar `correlationId`.                                             |
| RT06  | Retry básico                | Falhas temporárias devem poder ser reprocessadas automaticamente ao menos uma vez.                                 |
| RT07  | Dead-letter queue           | Mensagens que excederem o número de tentativas devem ir para uma fila de erro.                                     |
| RT08  | Idempotência                | Se uma mesma mensagem for processada duas vezes, o sistema deve evitar duplicar efeitos relevantes.                |

---

## 12. Escopo por fases

### Fase 1 — Fluxo mínimo

> Objetivo: provar o fluxo ponta a ponta.

- [ ] frontend cria pedido
- [ ] API publica `order.created`
- [ ] payment consome e responde
- [ ] frontend recebe atualização via WebSocket

### Fase 2 — Cadeia completa

- [x] inventory
- [x] realtime (fan-out)
- [x] timeline completa da saga
- [ ] notification (roadmap)
- [ ] shipping (roadmap)

### Fase 3 — Resiliência

- [ ] retries
- [ ] DLQ
- [ ] simulação de falhas
- [ ] tela de erros

### Fase 4 — Maturidade arquitetural

- [ ] idempotência
- [ ] versionamento de eventos
- [ ] melhor observabilidade
- [ ] health checks dos serviços

### Fase 5 — Preparação para Kubernetes

- [ ] externalizar configs
- [ ] containers por serviço
- [ ] readiness/liveness
- [ ] escala local
- [ ] separação mais realista da infraestrutura

---

## 13. Decisões arquiteturais

### 1. Broker

Você vai usar qual? Para estudo local, normalmente vale escolher algo simples de operar.

### 2. Comunicação com frontend

O WebSocket vai sair de um serviço dedicado ou da API principal?

> Sugestão: começar com um backend principal que recebe eventos internos e retransmite ao frontend.

### 3. Fonte da timeline

A timeline virá do estado atual dos serviços ou de um event log persistido?

> Sugestão: ter um `event_log` persistido. Isso melhora muito a visualização.

### 4. Status do pedido

Você vai calcular o status a partir do último evento ou persistir um read model?

> Sugestão: persistir um read model simples para a UI.

---

## 14. Critérios de sucesso

- [ ] subir todos os serviços localmente
- [ ] criar um pedido no frontend
- [ ] ver os eventos se propagando na fila
- [ ] ver a UI atualizar em tempo real
- [ ] simular falha em um serviço
- [ ] observar retry ou DLQ
- [ ] rastrear um fluxo por `correlationId`
- [ ] explicar claramente onde há acoplamento e onde há assincronia

---

## 15. Stack sugerida

| Camada      | Tecnologia          |
|-------------|---------------------|
| Backend     | Node.js + TypeScript |
| Frontend    | React               |
| WebSocket   | Socket.IO ou ws     |
| Broker      | RabbitMQ            |
| Banco       | Postgres            |
| Infra local | Docker Compose      |

- RabbitMQ costuma ser didático para filas, retries e DLQ
- Node/TS reduz fricção se já for seu terreno
- React te deixa focar na visualização

---

## Playbook E2E — SAGA orquestrada (M1–M5)

Suba todos os serviços com `bun run dev:all` (ou `bun run dev:debug` para attach de debugger). Crie um pedido pelo webclient ou monitor.

| Milestone | Como testar | Sequência esperada na `eventTimeline(correlationId)` |
|-----------|-------------|--------------------------------------------------------|
| **M1** | Pedido criado | `order.created` → `order.inventory-reservation-requested` → `inventory.reserved` |
| **M2** | Repetir até falha de estoque (~15%) | … → `inventory.failed` → `order.failed` |
| **M3** | Happy path (~80% pay) | … → `order.payment-requested` → `payment.approved` → `order.inventory-confirmation-requested` → `inventory.confirmed` → `order.completed` |
| **M4** | Repetir até falha de pagamento (~20%) | … → `payment.failed` → `order.inventory-release-requested` → `inventory.released` → `order.failed` |
| **M5** | Redelivery at-least-once | Re-publicar mesmo `eventId` → `ProcessedInboundEvent` bloqueia efeito duplicado |

Consulte status final: `orderById(id)` → `PROCESSING` | `COMPLETED` | `FAILED`.

---

## Desenvolvimento local

**Pré-requisitos:** Docker, [Bun](https://bun.sh).

1. `bun install` na raiz — instala todos os workspaces (lockfile único: `bun.lock`)
2. `bun run prisma:generate`
3. Copiar `.env.example` → `.env` nos serviços que precisam de configuração:
   - `repos/api-gateway`, `repos/order`, `repos/payment`, `repos/inventory`, `repos/realtime`, `repos/webclient`
4. `bun run dev:up` — sobe Postgres e RabbitMQ via Docker Compose (aguarda healthcheck)
5. `bun run db:migrate` — aplica migrations nos schemas `orders`, `payment` e `inventory`
6. `bun run dev:all` — sobe os 6 serviços com hot-reload (ou `bun dev:order`, `bun dev:api`, etc. individualmente)

### Portas locais

| Serviço | Porta |
|---------|-------|
| api-gateway (GraphQL) | 4001 |
| order (GraphQL) | 4002 |
| order (gRPC) | 50052 |
| payment (GraphQL) | 4003 |
| inventory (GraphQL) | 4004 |
| realtime (GraphQL / WebSocket) | 4005 |
| webclient (Vite) | 5173 |
| Postgres | 5432 |
| RabbitMQ (AMQP) | 5672 |
| RabbitMQ (management UI) | 15672 |

### Scripts de infraestrutura

| Comando | Descrição |
|---------|-----------|
| `bun run dev:up` | Sobe Postgres + RabbitMQ (idempotente) |
| `bun run dev:down` | Para containers (dados persistem no volume) |
| `bun run dev:logs` | Logs de Postgres e RabbitMQ |
| `bun run db:migrate` | `prisma migrate deploy` em order → payment → inventory |
| `bun run db:reset` | **Destrutivo** — apaga volume e reaplica migrations (uso manual) |
| `bun run dev:all` | Todos os serviços em paralelo no host |
| `bun run dev:debug` | Igual ao `dev:all`, com Node inspector nas portas 9229–9233 |

Alternativa para migrations via Compose (útil em CI ou sem bun no host para migrate):

```bash
docker compose --profile migrate run --rm migrate
```

**Conflito de porta:** se já houver Postgres/RabbitMQ local, use variáveis ao subir a infra:

```bash
POSTGRES_PORT=5433 RABBITMQ_PORT=5673 bun run dev:up
```

Ajuste `DATABASE_URL` e `RABBITMQ_URL` nos `.env` dos serviços para as portas escolhidas.

Antes de abrir PR: `bun run lint && bun run typecheck && bun run prisma:validate && bun run format:check && bun run build && bun run test`

Para correção automática de ESLint nos serviços Nest: `bun run lint:fix`.

---

## CI

O pipeline ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) roda em `ubuntu-latest` a cada push em `main` e em pull requests. Execuções antigas do mesmo branch são canceladas automaticamente.

| Gate | Comando |
|------|---------|
| Lockfile reprodutível | `bun install --frozen-lockfile` |
| ESLint (7 membros) | `bun run lint` |
| TypeScript | `bun run typecheck` |
| Schema Prisma | `bun run prisma:validate` |
| Formatação | `bun run format:check` |
| Build | `bun run build` |
| Testes unitários | `bun run test` |

---

## Fora de escopo inicial

- autenticação robusta
- Kubernetes
- observabilidade enterprise
- tracing distribuído completo
- escalabilidade real em produção
