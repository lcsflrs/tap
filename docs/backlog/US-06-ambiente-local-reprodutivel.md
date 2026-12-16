# US-06 — Ambiente local reprodutível (Docker Compose + migrations coordenadas)

**Tier:** 1 (loop de feedback)
**Tipo:** Infraestrutura de desenvolvimento
**Depende de:** nada (pode ir em paralelo com US-04/US-05)
**Bloqueia:** US-16 (testes de integração), e na prática qualquer verificação ponta a ponta feita por agente

---

## História

> Como **desenvolvedor ou agente trabalhando numa feature**,
> quero **subir Postgres, RabbitMQ e as migrations com um comando**,
> para que **eu consiga executar e verificar o fluxo completo da saga sem depender de infraestrutura previamente instalada na máquina**.

---

## Contexto e evidência

- Não existe nenhum `Dockerfile`, `docker-compose.yml` nem `compose.yaml` no repositório.
- O `README.md` lista Docker Compose como requisito não-funcional (**RNF08 — "Ambiente local simples: rodar localmente com Docker Compose"**). É uma promessa não cumprida na documentação.
- Hoje assume-se Postgres em `localhost:5432` e RabbitMQ em `amqp://guest:guest@localhost:5672` já rodando, instalados manualmente.
- As migrations são rodadas à mão, serviço a serviço (`bunx prisma migrate dev` em order, payment e inventory). Não existe runner coordenado, nem seed.
- `repos/realtime` e `repos/webclient` **não têm `.env.example`**, apesar de consumirem 9 e 2 variáveis respectivamente.

O impacto para o objetivo do backlog é direto: um agente que não consegue subir o sistema não consegue verificar o que escreveu. Ele entrega código plausível e não executado.

---

## Escopo

### Dentro

1. `compose.yaml` na raiz com:
   - **postgres** (versão pinada), com healthcheck, volume nomeado e criação do banco `tap`.
   - **rabbitmq** com plugin de management, healthcheck e portas 5672/15672.
   - Serviço one-shot **`migrate`**, dependente do healthcheck do Postgres, que roda `prisma migrate deploy` para order, payment e inventory em sequência.
2. Script de raiz `db:migrate` que executa as três migrations na ordem correta, utilizável fora do Compose.
3. Script de raiz `dev:up` / `dev:down` (Compose) e ajuste do `README.md` para o fluxo real: `dev:up` → `db:migrate` → `mprocs`.
4. `.env.example` para `repos/realtime` (`RABBITMQ_URL`, `PORT`, `HEALTH_POLL_MS`, `HEALTH_FETCH_TIMEOUT_MS`, `API_GATEWAY_GRAPHQL_URL`, `ORDER_GRAPHQL_URL`, `PAYMENT_GRAPHQL_URL`, `INVENTORY_GRAPHQL_URL`, `REALTIME_GRAPHQL_URL`) e para `repos/webclient` (`VITE_API_GATEWAY_GRAPHQL_URL`, `VITE_REALTIME_WS_URL`).
5. Documentar no `.env.example` do order as variáveis de outbox hoje não documentadas: `OUTBOX_WORKER_ENABLED`, `OUTBOX_POLL_MS`, `OUTBOX_BATCH_SIZE`, `OUTBOX_MAX_ATTEMPTS`, `OUTBOX_SHUTDOWN_DRAIN_MS`, `OUTBOX_POST_PUBLISH_BACKOFF_MS`.
6. Script `db:reset` explícito e separado, que nunca roda automaticamente.

### Fora

- **Containerizar os serviços Nest.** Nesta US o Compose sobe apenas infraestrutura; os serviços continuam rodando via `mprocs` no host, preservando o hot-reload. Containerizar as aplicações é trabalho separado, para quando houver deploy.
- Kubernetes, Helm, Terraform.
- Separação física dos bancos por serviço — decisão de lançamento, registrada como ADR na US-09.

---

## Critérios de aceite

1. Num host com apenas Docker e bun instalados, a sequência `bun run dev:up` → `bun run db:migrate` → `mprocs` sobe o sistema completo e permite criar um pedido que chega a `COMPLETED`.
2. `bun run dev:up` é idempotente: rodar duas vezes não quebra nem duplica dados.
3. O serviço `migrate` só executa após o healthcheck do Postgres passar; não há race de "banco ainda subindo".
4. Os três schemas (`orders`, `payment`, `inventory`) existem e estão migrados ao final do `db:migrate`.
5. Os dados sobrevivem a `dev:down` seguido de `dev:up` (volume nomeado).
6. `db:reset` está documentado como destrutivo e não é invocado por nenhum outro script.
7. Todo `.env.example` do repositório lista todas as variáveis efetivamente lidas pelo serviço correspondente.
8. O `README.md` não contém mais instruções que dependam de Postgres/RabbitMQ instalados manualmente.

---

## Notas técnicas

- Pinar as versões das imagens (ex.: `postgres:16-alpine`, `rabbitmq:3-management-alpine`). `latest` inviabiliza reprodutibilidade, que é o ponto da US.
- O healthcheck do RabbitMQ deve usar `rabbitmq-diagnostics -q ping`, não apenas checagem de porta.
- O usuário do Postgres precisa de permissão para criar schemas — os `DATABASE_URL` atuais usam `postgres:postgres` e o parâmetro `?schema=`.
- Atenção: o `schema.prisma` do **order** declara `schemas = ["orders"]` (multi-schema) enquanto payment e inventory usam apenas o parâmetro `?schema=` na URL. As duas abordagens funcionam, mas o serviço `migrate` precisa respeitar cada uma. Uniformizar as duas é opcional aqui e melhor tratado junto da US-09 (ADR).
- Considerar adicionar um `dev:logs` para facilitar diagnóstico pelo agente.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Divergência entre o Postgres do Compose e o instalado localmente na máquina do dev | Documentar a migração e usar porta padrão; se houver conflito, expor porta alternativa via variável |
| `migrate deploy` falhar por drift nas migrations existentes | Rodar contra volume limpo antes de fechar a US; as migrations commitadas (8 em order, 3 em payment, 2 em inventory) devem aplicar do zero |
| Agente rodar `db:reset` por engano | Nome explícito, sem alias curto, e aviso no `AGENTS.md` (já há regra proibindo comandos destrutivos sem confirmação) |
