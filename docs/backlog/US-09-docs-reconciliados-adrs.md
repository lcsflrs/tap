# US-09 — Reconciliar documentação com a realidade e registrar ADRs

**Tier:** 2 (fonte única de verdade)
**Tipo:** Documentação / governança técnica
**Depende de:** US-06, US-07, US-08 (a documentação deve descrever o estado final, não um alvo móvel)
**Bloqueia:** US-10

---

## História

> Como **agente lendo `AGENTS.md` e o docset antes de escrever código**,
> quero **que toda afirmação da documentação seja verdadeira sobre o repositório atual**,
> para que **eu não tome decisões confiantes a partir de premissas falsas**.

---

## Contexto e evidência

Documentação faltando faz o agente perguntar. Documentação **errada** faz o agente agir errado com confiança — é estritamente pior. Divergências verificadas hoje:

| Afirmação na doc | Realidade |
|---|---|
| `AGENTS.md` lista `repos/notification/` na árvore do monorepo | O diretório não existe |
| `README.md` inclui Notification Service no MVP | Não implementado |
| `README.md` RNF08: "rodar localmente com Docker Compose" | Não havia Compose (resolvido pela US-06) |
| `README.md` / playbook citam `bun dev:debug` | Script inexistente na raiz; o equivalente é `mprocs.debug.yaml` |
| `AGENTS.md` cita `bun dev:api-gateway` | O script real é `dev:api` |
| `AGENTS.md`: "Se a tarefa exige desviar de uma convenção, atualize `repos/api-gateway/docs/`" | `repos/api-gateway/docs/` não existe |
| `README.md` descreve fluxo antigo (payment consome `order.created`, inventory consome `payment.approved`) | Superado pela saga orquestrada descrita em `docs/servicos-e-eventos.md` e na regra do Cursor |
| `repos/inventory/docs/` | Cópia quase integral de `repos/order/docs/` (8 de 9 arquivos idênticos), gerando dois docsets que divergem independentemente |

Além disso, várias decisões arquiteturais corretas hoje **parecem inconsistências** para quem lê o código sem contexto — e é exatamente isso que faz um agente "corrigir" o que não está quebrado.

---

## Escopo

### Dentro

1. Corrigir todas as divergências da tabela acima em `AGENTS.md`, `README.md` e `.cursor/rules/events-overview.mdc`.
2. Colapsar `repos/inventory/docs/` num ponteiro para `repos/order/docs/`, mantendo apenas o que for genuinamente específico do inventory.
3. Criar `docs/adr/` com os registros abaixo, cada um no formato: contexto, decisão, alternativas consideradas, consequências, status.
4. Referenciar o índice de ADRs a partir do `AGENTS.md`.

### ADRs a registrar

| ADR | Decisão |
|---|---|
| **ADR-001 — Um Postgres com schema por serviço em desenvolvimento** | Schemas separados (`orders`, `payment`, `inventory`) num único banco é escolha **de desenvolvimento local**. A separação física em bancos independentes acontece no lançamento do produto. Registrar isto explicitamente é o que impede um agente de "consertar" o isolamento agora, ou de assumir que pode fazer join entre schemas. |
| **ADR-002 — Saga orquestrada, não coreografada** | A máquina de estados vive no agregado `Order`, com guardas por `sagaStep`. Consequência aceita: `order` conhece o vocabulário dos participantes (15 routing keys contra 3 em payment). |
| **ADR-003 — `order` mantém GraphQL em `:4002` além do gRPC em `:50052`** | O GraphQL permanece para o health poll do `realtime` e para debug local; não é a superfície de escrita para o cliente. Sem isto documentado, parece duplicação a ser removida. |
| **ADR-004 — Kernel compartilhado (`@tap/kernel`)** | Consequência da US-07. Registrar o trade-off aceito: acoplamento de evolução entre os serviços em troca de consistência, viável enquanto houver deploy em lockstep e um time. |
| **ADR-005 — Entrega at-least-once com dedupe por `eventId`** | Outbox transacional na publicação + `ProcessedInboundEvent` na mesma transação do handler. Consequência: consumidores **precisam** ser idempotentes; ordenação não é garantida entre routing keys distintas. |
| **ADR-006 — `api-gateway` é BFF puro** | Sem domínio, sem Prisma, sem broker, sem CQRS. Já está no `AGENTS.md` como regra; virar ADR dá a ela o "porquê" e o critério de revisão. |

### Fora

- Reescrever o docset de `repos/order/docs/` (01–08). Ele está correto e é a referência que funcionou; esta US o ajusta pontualmente onde a US-07/US-08 mudarem imports e estrutura.
- Documentação de API para consumidores externos.

---

## Critérios de aceite

1. Nenhum caminho, script ou serviço citado em `AGENTS.md` ou `README.md` deixa de existir. Verificável mecanicamente: extrair as referências a `repos/*`, `bun <script>` e arquivos, e checar existência.
2. `docs/adr/` contém os seis ADRs, todos com status explícito (`Aceito` / `Aceito — revisar no lançamento`).
3. ADR-001 declara sem ambiguidade que a divisão em bancos separados é o alvo do lançamento e que schemas compartilhados são uma escolha temporária de dev.
4. `repos/inventory/docs/` não contém mais cópias de arquivos de `repos/order/docs/`.
5. `AGENTS.md` aponta para o índice de ADRs e para o docset canônico, e a instrução de "onde atualizar a documentação ao divergir" referencia um caminho existente.
6. `.cursor/rules/events-overview.mdc` descreve a topologia real de serviços (sem `notification`).
7. Um agente que leia apenas `AGENTS.md` + `docs/adr/` consegue responder corretamente: quantos serviços existem, quem orquestra a saga, por que o order tem duas superfícies de rede, e por que os schemas são compartilhados.

---

## Notas técnicas

- Considerar adicionar ao CI (US-05) um passo leve que valide os links e caminhos citados na documentação. Documentação drifta silenciosamente; esta é a única forma de manter o critério 1 verdadeiro ao longo do tempo.
- Sobre o serviço `notification`: decidir entre **remover as menções** ou **registrar como backlog explícito** numa seção de "não implementado". Recomendação: remover da árvore de arquitetura e citar apenas numa seção de roadmap, para que não pareça código existente.
- ADRs devem ser curtos — uma página. O valor está no "por que" e nas alternativas descartadas, não em detalhamento técnico, que vive no docset.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Docs voltarem a drifar após esta US | Passo de validação de caminhos no CI; regra no `AGENTS.md` de atualizar ADR antes de divergir (já existe, mas hoje aponta para caminho inexistente) |
| ADRs virarem documentação genérica sem valor | Cada ADR precisa citar a alternativa descartada e o gatilho de revisão |
