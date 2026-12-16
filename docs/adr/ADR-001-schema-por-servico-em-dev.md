# ADR-001 — Um Postgres com schema por serviço em desenvolvimento

**Status:** Aceito — revisar no lançamento

## Contexto

Os três write-models (`order`, `payment`, `inventory`) precisam de isolamento de dados. Em produção, cada bounded context teria seu próprio banco físico. No ambiente de desenvolvimento local, operar três instâncias Postgres separadas adiciona complexidade desnecessária para um playground de aprendizado.

Hoje, cada serviço usa `DATABASE_URL` com `?schema=orders`, `?schema=payment` ou `?schema=inventory` apontando ao **mesmo** banco `tap` no Postgres do Docker Compose.

## Decisão

Usar **um único Postgres** com **schemas separados por serviço** como escolha **temporária de desenvolvimento local**.

- Isolamento lógico via schema Prisma (`?schema=...`).
- Cada serviço tem seu próprio Prisma client em `generated/prisma/`.
- **Não** fazer join entre schemas — cada serviço acessa apenas seu schema.

A **separação física em bancos independentes** é o alvo do lançamento do produto (ver US-19 no backlog).

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|-------------|------------------------|
| Três instâncias Postgres no Compose | Mais containers, mais `.env`, mais friction para novos desenvolvedores e agentes |
| Um schema compartilhado com prefixo de tabela | Viola isolamento de bounded context; facilita joins acidentais |
| SQLite por serviço | Diverge do stack de produção (Postgres + Prisma adapter-pg) |

## Consequências

- **Positivas:** setup local simples (`bun run dev:up` sobe um Postgres); migrations coordenadas por schema; aprendizado focado em EDA, não em infra de banco.
- **Negativas:** um agente pode assumir erroneamente que joins cross-schema são aceitáveis; falha de um Postgres derruba todos os serviços.
- **Gatilho de revisão:** lançamento do produto — migrar a separação física de bancos e atualizar este ADR.
