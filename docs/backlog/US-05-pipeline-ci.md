# US-05 — Pipeline de CI

**Tier:** 1 (loop de feedback)
**Tipo:** Infraestrutura de engenharia
**Depende de:** Tier 0 (US-01, US-02, US-03) e US-04 (workspace)
**Bloqueia:** nada formalmente, mas protege todas as US seguintes

---

## História

> Como **mantenedor do monorepo**,
> quero **um pipeline que valide instalação, lint, build e testes a cada push e pull request**,
> para que **qualquer contribuição — humana ou de agente — receba um sinal automático de "isto viola o padrão" sem depender de revisão manual**.

---

## Contexto e evidência

Não existe CI de nenhum tipo no repositório: não há `.github/workflows/`, `.gitlab-ci.yml`, `Jenkinsfile` nem equivalente.

A ausência não é teórica — cada defeito abaixo está no `main` e teria sido barrado por esta US:

| Defeito | Gate que faltou |
|---|---|
| `fetch` de instrumentação de debug no `PrismaService` do order | lint / revisão |
| `repos/order/package.json` com `"name": "api-gateway"` | build de workspace |
| Suíte do inventory quebrada (`id.ts` importa `bun`, Jest não resolve) | `test` |
| `test:e2e` em 5 serviços apontando para `test/jest-e2e.json` inexistente | `test` |
| `start:prod` de order e payment apontando para `dist/@core/main.js` (build emite `dist/src/@core/main.js`; corrigido na US-02) | build + smoke |
| `@tap/contracts` obsoleto nos `bun.lock` sem `package.json` correspondente | `install --frozen-lockfile` |

Esta é a US de maior alavancagem do backlog para o objetivo de padronização: é o único mecanismo que dá feedback a um agente autônomo quando o humano não está na sala.

---

## Escopo

### Dentro

1. Workflow `.github/workflows/ci.yml` disparado em `push` para `main` e em `pull_request`.
2. Job de validação com os passos, nesta ordem:
   - `bun install --frozen-lockfile` (raiz)
   - `bun run lint`
   - `bun run typecheck`
   - `bun run build`
   - `bun run test`
3. Passo de validação de schema Prisma: `prisma validate` nos três serviços com banco.
4. Passo de verificação de formatação: `prettier --check` nos membros que têm Prettier configurado.
5. Cache de dependências do bun por hash do `bun.lock`.
6. Concurrency group que cancela execuções antigas do mesmo branch.
7. Badge de status no `README.md`.

### Fora

- Testes de integração com serviços reais (Postgres/RabbitMQ) — entram na US-16, depois que a US-06 fornecer o Compose.
- Deploy, publicação de imagem, release.
- Thresholds de cobertura — sem base de testes ainda, viraria ruído.

---

## Critérios de aceite

1. Um PR com erro de ESLint em qualquer um dos 7 membros falha o pipeline.
2. Um PR que altere `package.json` sem atualizar o `bun.lock` falha no `--frozen-lockfile`.
3. Um PR que quebre a compilação de qualquer serviço falha no `build`.
4. Um PR que quebre `order.aggregate.spec.ts` ou `outbox-worker.service.spec.ts` falha no `test`.
5. O pipeline passa verde no `main` atual **após** o Tier 0 e a US-04 estarem aplicados.
6. Tempo total de execução abaixo de 10 minutos com cache quente.
7. O `README.md` exibe o badge e documenta o que o CI valida.

---

## Notas técnicas

- Usar `oven-sh/setup-bun` com versão pinada; não usar `latest`.
- Rodar em `ubuntu-latest`. Atenção: o desenvolvimento é em Windows e há `forceConsistentCasingInFileNames: false` nos tsconfigs — é provável que o primeiro run exponha imports com casing divergente. Tratar como parte do trabalho desta US.
- Preferir **um job único sequencial** a uma matriz por serviço nesta primeira versão: o workspace unificado torna o `install` compartilhado, e a matriz reinstalaria tudo N vezes. Matriz só faz sentido quando houver testes de integração pesados.
- O passo `typecheck` exige um script novo por membro (`tsc --noEmit`); hoje só existe `build`. Vale porque `nest build` não checa arquivos fora do `tsconfig.build.json` (specs, por exemplo).
- Não adicionar `continue-on-error` em nenhum passo. Um CI que pode falhar sem consequência não é um gate.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Pipeline nasce vermelho e é ignorado | O Tier 0 é pré-requisito declarado; validar localmente todos os passos antes de abrir o PR do workflow |
| Diferenças Windows→Linux (casing de path, `endOfLine`) | Corrigir dentro desta US; considerar adicionar `.editorconfig` junto |
| Lentidão por rebuild de Prisma client | Cachear `generated/` por hash do `schema.prisma`, ou aceitar o custo nesta versão |
