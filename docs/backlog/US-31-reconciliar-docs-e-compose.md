# US-31 — Reconciliar docs defasados, compose e backlog

**Tier:** 2 (fonte única de verdade)
**Tipo:** Documentação / ambiente
**Depende de:** nada
**Relacionada:** US-09, US-10, US-06

---

## História

> Como **agente ou desenvolvedor novo**,
> quero **que os documentos e o compose descrevam o sistema como ele é**,
> para que **eu não tome decisões com base em informação já superada**.

---

## Contexto e evidência

1. `docs/servicos-e-eventos.md` (cabeçalho "jun/2026") ainda lista `partner` em "Serviços planejados mas ainda não implementados" e diz que "nenhum evento de `partner` integra o catálogo". O serviço existe em `repos/partner` com schema, migrations e eventos de domínio, mas **sem entrypoint**. Também trata `auth`/wallet de forma parcial no mapa de serviços.
2. `compose.yaml`, serviço `migrate` (profile `migrate`): só define `DATABASE_URL_ORDER`, `_PAYMENT` e `_INVENTORY`. `scripts/db-migrate.sh` e o CI já usam também `_AUTH` e `_PARTNER`. Rodar o `migrate` do compose não migra `auth` nem `partner`.
3. `docs/backlog/README.md` lista US-11 e US-13 como "Corrigir as garantias" sem indicar o que já foi entregue: o código atual tem retry com backoff, DLQ e prefetch (US-11), mas **não** tem `SKIP LOCKED` (US-13) nem watchdog (US-12). Não há marcação de status por US.
4. O backlog Tier 0 (US-01 a US-03) não indica se foi concluído.
5. Há quatro arquivos modificados e não commitados no working tree (`otp.service.spec.ts` e três `repos/contracts/src/generated/**`), com avisos de conversão LF→CRLF, o que sugere ruído de fim de linha em arquivos gerados que o `contracts:verify` compara.
6. `AGENTS.md` cita `repos/realtime/docs/` e `repos/inventory/docs/` como docsets locais; confirmar que existem e estão atuais.

---

## Escopo

### Dentro

1. Atualizar `docs/servicos-e-eventos.md`: estado real do `partner`, `auth` e wallet, catálogo de eventos, tabelas de portas e produtores. Remover a data fixa ou revisá-la.
2. Corrigir o serviço `migrate` do `compose.yaml` com todas as URLs, ou fazê-lo ler do mesmo mapeamento do script.
3. Adicionar **coluna de status** (Feito / Parcial / Aberto / Não iniciado) no `docs/backlog/README.md`, com verificação por evidência no código. Incluir as US-21 a US-31.
4. Resolver o ruído de fim de linha: checar `.gitattributes` para `repos/contracts/src/generated/**` (`-text` ou `eol=lf`) e commitar a regeneração se houver mudança real.
5. Conferir links e docsets locais do `AGENTS.md`.
6. Rodar a skill `doc-cleanup` sobre `docs/` para achar log de trabalho concluído e contradições.

### Fora

- Reescrever os ADRs (só revisar status).

---

## Critérios de aceite

1. Nenhum documento afirma que o `partner` não existe; todos descrevem "scaffold + domínio + persistência, sem transporte".
2. `docker compose --profile migrate up migrate` migra os cinco schemas.
3. O README do backlog mostra o status de cada US com um link para a evidência.
4. `bun run contracts:verify` passa em checkout limpo, em Windows e em Linux.
5. `grep` por referências quebradas em `docs/` e `AGENTS.md` não encontra links mortos.

---

## Notas técnicas

- Manter o status como tabela única, e não espalhar "FEITO" dentro de cada US (evita o mesmo problema de documento defasado).
- Se o `contracts:verify` falhar só por CRLF, o conserto é em `.gitattributes`, não nos arquivos gerados (têm header `DO NOT EDIT`).

---

## Riscos

| Risco | Mitigação |
|---|---|
| Documentação voltar a ficar defasada | Checagem de links no CI e a coluna de status como única fonte |
