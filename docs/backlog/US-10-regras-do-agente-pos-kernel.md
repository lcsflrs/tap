# US-10 — Atualizar as regras do agente para o padrão pós-kernel

**Tier:** 2 (fonte única de verdade)
**Tipo:** Governança / contexto de agente
**Depende de:** US-07, US-08, US-09
**Valor:** sem esta US, os itens 7 e 8 rendem metade — o trabalho estrutural existe, mas o agente continua sendo instruído a copiar

---

## História

> Como **agente recebendo a tarefa "adicione um novo evento" ou "crie um novo serviço participante"**,
> quero **que as regras do projeto descrevam o padrão pós-kernel (importar, não copiar)**,
> para que **eu produza código consistente na primeira tentativa, sem recriar scaffolding que já existe**.

---

## Contexto e evidência

As regras em `.cursor/rules/` e o docset em `repos/order/docs/` foram escritos para um mundo em que cada serviço carrega sua própria cópia do scaffolding. Isso funcionou — payment e inventory são clones fiéis do padrão, o que prova que a documentação cumpriu seu papel.

Depois da US-07 e da US-08, as instruções ficam **ativamente erradas**:

- `repos/order/docs/02-folder-structure.md` descreve uma árvore que inclui arquivos que passaram a viver no kernel.
- `repos/order/docs/08-recipes.md` ensina receitas passo a passo que hoje implicam criar/copiar arquivos que não devem mais existir por serviço.
- `.cursor/rules/events-conventions.mdc` descreve as convenções de evento assumindo os arquivos locais.
- `AGENTS.md` diz "confira se o serviço já implementa os mesmos padrões do docset; se encontrar divergência não documentada, adote o padrão do `order/docs/`" — uma instrução de convergência por cópia.

Um agente lendo isso após a US-07 vai recriar localmente o que deveria importar. O resultado é o drift que a US-07 acabou de eliminar.

---

## Escopo

### Dentro

1. Reescrever `.cursor/rules/events-conventions.mdc` para o modelo pós-kernel: **o que se importa** de `@tap/kernel` e `@tap/contracts`, **o que se implementa localmente** (agregado, eventos e payloads de contexto, `routing-keys.ts`, handlers, consumers), e **o que nunca se duplica**.
2. Atualizar `.cursor/rules/events-overview.mdc` com a topologia real e a fronteira kernel/serviço.
3. Atualizar `repos/order/docs/02-folder-structure.md` e `08-recipes.md` para o novo layout e as novas receitas.
4. Atualizar a seção "Para replicar os padrões em outro serviço" do `AGENTS.md`, trocando "clone o padrão do order" por "importe o kernel e implemente apenas o contexto".
5. Escrever a receita canônica **"adicionar um novo evento de integração"** ponta a ponta no modelo novo: declarar routing key, criar evento e payload de domínio, emitir pelo agregado, publicar via `DomainEventPublisher`, consumir com dedupe, e o que **não** precisa ser criado.
6. Escrever a receita **"adicionar um novo serviço participante"**: membro do workspace, dependência do kernel, schema Prisma com as tabelas de outbox/event-store/dedupe, wiring de módulos — enumerando o que vem pronto.
7. Adicionar às regras uma seção curta de "anti-padrões detectáveis": copiar arquivos do kernel para dentro de um serviço, publicar direto via `RabbitmqService` em código de aplicação, handler de escrita sem `@Transactional()`, editar tipos gerados de `@tap/contracts` à mão.

### Fora

- Gerador/scaffolding automatizado (schematic do Nest ou similar). É um passo natural depois desta US, mas só se justifica quando houver um quarto serviço participante no horizonte.
- Reescrita dos docs 01, 03–07, que continuam válidos.

---

## Critérios de aceite

1. Nenhuma regra ou receita instrui a copiar arquivos entre serviços.
2. Toda árvore de diretórios citada nas regras e nos docs 02/08 corresponde ao estado real de `repos/order/src` após as US-07 e US-08.
3. Existe uma receita "novo evento de integração" que um agente consegue seguir sem consultar o código de outro serviço.
4. Existe uma receita "novo serviço participante" que distingue explicitamente o que vem do kernel do que é implementação local.
5. A seção de anti-padrões lista, no mínimo, os quatro itens do escopo 7.
6. **Teste de validação:** delegar a um agente, com contexto limpo, a tarefa "adicionar um evento `order.cancelled` emitido pelo order e consumido pelo inventory", usando apenas as regras e o docset. O resultado não deve criar cópias de arquivos do kernel nem publicar direto no broker.

---

## Notas técnicas

- O critério 6 é o único critério real desta US — os demais são condições necessárias. Vale executá-lo de verdade, num agente separado, e ajustar as regras com base no que ele errar.
- Regras do Cursor são carregadas sempre; manter `events-conventions.mdc` conciso. Detalhamento longo pertence ao docset, referenciado por caminho.
- Deixar explícito nas regras **onde é permitido divergir** e qual o procedimento (registrar ADR antes — ver US-09). Uma regra sem válvula de escape é contornada em silêncio.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Regras crescerem a ponto de consumir contexto útil | Limite prático de tamanho; empurrar detalhe para o docset |
| Receitas envelhecerem junto com o código | Validação de caminhos no CI (US-09) cobre parcialmente; o critério 6 deve ser reexecutado após mudanças estruturais |
