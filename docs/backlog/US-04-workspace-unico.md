# US-04 — Workspace único com lockfile consolidado

**Tier:** 1 (loop de feedback)
**Tipo:** Débito técnico / infraestrutura de repositório
**Depende de:** Tier 0 (US-02 — `repos/order/package.json` precisa ter `"name": "order"` antes)
**Bloqueia:** US-05 (CI), US-07 (kernel), US-08 (contracts)

---

## História

> Como **desenvolvedor (humano ou agente)** deste monorepo,
> quero **uma única instalação de dependências e um único lockfile na raiz**,
> para que **eu possa instalar, buildar e testar todos os serviços com um comando reprodutível, e para que pacotes internos possam ser referenciados por nome em vez de caminho relativo**.

---

## Contexto e evidência

Hoje o repositório é um agrupamento de projetos independentes, não um workspace:

- A raiz `package.json` **não tem campo `workspaces`**, não tem dependências e não tem lockfile.
- Cada um dos 5 serviços Nest tem **dois lockfiles simultâneos**: `bun.lock` e `pnpm-lock.yaml`. Os arquivos `pnpm-lock.yaml` têm o mesmo tamanho em byte nos 5 repos, indicando cópia.
- `repos/webclient` tem só `bun.lock`. `repos/contracts` não tem lockfile nenhum.
- `repos/api-gateway/bun.lock` e `repos/order/bun.lock` contêm entradas de `@tap/contracts` (`file:../contracts`) que **não existem no `package.json` correspondente** — resíduo obsoleto.
- Consequência direta: `@tap/contracts` não pode ser importado por nome, e os tipos gRPC são mantidos em três cópias manuais.

---

## Escopo

### Dentro

1. Adotar **bun workspaces** na raiz: `"workspaces": ["repos/*"]`.
2. Remover todos os `pnpm-lock.yaml` e todos os `bun.lock` por repo; gerar **um** `bun.lock` na raiz.
3. Adicionar `repos/contracts` como membro do workspace (ele já tem `package.json` com `"name": "@tap/contracts"`).
4. Adicionar scripts agregadores na raiz: `lint`, `build`, `test`, `typecheck` — cada um iterando pelos membros.
5. Ajustar o script `test` da raiz, que hoje encadeia os 5 serviços com `&&` e falha no primeiro que não tem teste.
6. Validar que `prisma generate` continua produzindo o client em `repos/<serviço>/generated/prisma/` após o hoisting de `node_modules`.
7. Validar que os assets de `nest-cli.json` (cópia de `contracts/proto/**/*.proto`) continuam resolvendo.
8. Atualizar `README.md` e `AGENTS.md` com o novo fluxo de instalação.

### Fora

- Extrair o kernel compartilhado (US-07).
- Codegen de protobuf (US-08).
- Configurar CI (US-05) — esta US apenas deixa o terreno pronto.

---

## Critérios de aceite

1. `bun install` na raiz, a partir de um clone limpo, instala todos os membros e cria **exatamente um** `bun.lock`, na raiz.
2. `git ls-files | grep -E 'pnpm-lock|repos/.*/bun.lock'` retorna vazio.
3. `bun install --frozen-lockfile` na raiz completa com exit code 0 (pré-requisito do CI).
4. `bun run build` na raiz builda os 7 membros com exit code 0.
5. `bun run lint` na raiz roda o ESLint dos 7 membros com exit code 0.
6. `bun run test` na raiz completa com exit code 0 (assumindo o Tier 0 aplicado).
7. `bun run --cwd repos/order start:dev` continua subindo o serviço, com o Prisma client resolvido e o gRPC encontrando o `.proto`.
8. `mprocs` continua subindo os 6 processos sem alteração de comportamento.
9. `README.md` e `AGENTS.md` descrevem o fluxo real (`bun install` na raiz, não por repo).

---

## Notas técnicas

- **Risco principal — Prisma + hoisting.** Os três serviços com Prisma geram client em `generated/prisma/` e importam por caminho relativo (`../../../generated/prisma/client`). Com `node_modules` hoisted, o binário `prisma` passa a ser único na raiz. Verificar que cada `prisma.config.ts` continua apontando para o `schema.prisma` correto e que `bunx prisma generate` rodado a partir de `repos/<serviço>` gera no diretório local. Se houver conflito de versões do `@prisma/client` entre serviços, isso vira um bloqueio explícito — hoje todos usam `^7.7.0`, então deve hoistar limpo.
- **`@types/bun`** está declarado apenas em `repos/inventory`. Após a US-07 o import de `bun` some do código de produção; até lá, manter a devDependency.
- **Scripts agregadores:** preferir iteração explícita por membro a um `--filter` genérico, para que a saída do CI identifique qual serviço falhou.
- **Ordem de build:** após US-07/US-08 haverá dependência entre membros (`@tap/kernel`, `@tap/contracts` antes dos serviços). Já deixar o script `build` da raiz com ordem determinística, kernel e contracts primeiro.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Hoisting quebra a geração/resolução do Prisma client | Validar critério 7 antes de remover os lockfiles antigos; manter os lockfiles num commit separado para permitir revert |
| Divergência oculta de versão transitiva entre serviços | Rodar `bun run build` e `bun run test` em todos os membros antes de fechar |
| `nest-cli.json` assets com path relativo `../../contracts/proto` | Coberto pelo critério 7; se quebrar, a correção definitiva vem na US-08 |
