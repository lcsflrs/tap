# Operation + Bar — continuidade da implementação

Última verificação de código: **2026-09-09**, no workspace local. Em **2026-10-12** o usuário aprovou o produtor de P-02; essa chamada só registrou a decisão. A inspeção de setembro inclui alterações ainda pendentes no Git; o histórico de commits sozinho representa apenas parte do trabalho disponível.

## Ponto de continuidade

**O código alcança o Passo 3 e inclui o receptor interno de P-02, com persistência e consulta Partner–Seller verificadas em PostgreSQL.** A opção 1 de onboarding coordenado foi aprovada em 2026-09-09. Em 2026-10-12 o usuário definiu o produtor: o backoffice administrativo coordena, o payment confirma o cadastro do Seller e o partner só grava o vínculo. Essa fundação em payment ainda não foi implementada. A idempotência concorrente de P-01 foi corrigida e verificada: os 14 testes de fundação/criação passaram com PostgreSQL/CLS reais, incluindo os nove cenários do Passo 3. As validações locais de P-01 e do Passo 3 estão concluídas. O Passo 4 segue como próximo caso de uso de Operation depois do Passo P-02 produtor.

P-04 é o gate de identidade de Worker fornecida por auth e habilita o Passo 6. Os métodos de Worker, Seller e ativação já presentes nos aggregates pertencem ao domínio puro do Passo 2. A entrega dos casos de uso correspondentes exige também handlers, adapters, persistência e testes de integração.

**Decisão de 2026-10-12:** o produtor de P-02 está especificado no ADR-009,
itens 30–34, e no Passo P-02 produtor do plano. O backoffice administrativo é
o coordenador e a fonte da evidência. Payment cria ou reconhece o Seller e
devolve `sellerId`. Partner não cria Seller e payment não grava a relação. A
aptidão para cobrança permanece em P-03. Nenhum código foi alterado nesta
chamada; o Passo 4 continua dependente da implementação desse produtor. Os
testes históricos de PostgreSQL continuam evidência das execuções de
2026-09-09, sem reexecução nesta chamada.

Este arquivo registra evidências de andamento. As fontes de requisitos continuam sendo o [packet](./operation-bar.packet.md), o [modelo aprovado](./operation-bar-domain-model.md) e o [passo selecionado do plano](./operation-bar-implementation-plan.md), com as decisões do [ADR-009](../adr/ADR-009-partner-operation-bar.md).

## Evidências por incremento

Os caminhos abaixo são relativos à raiz do monorepo.

| Incremento | Evidência encontrada | Situação verificada |
| --- | --- | --- |
| 0 — arquitetura | `docs/adr/ADR-009-partner-operation-bar.md` | ADR aceito; contratos P-01 a P-05 registrados. |
| 1 — scaffold | `repos/partner/src/infrastructure/infrastructure.module.ts`, `repos/partner/prisma/migrations/20260825010000_init_partner_infrastructure/migration.sql` | Serviço e wiring do kernel presentes; testes estruturais passaram. Startup e gates completos aguardam revalidação. |
| 2 — domínio puro | `repos/partner/src/domain/model/operation.aggregate.ts`, `bar.aggregate.ts` e respectivos `.spec.ts` | Seleção inicial de Seller, ativação, roster e autorização presentes no domínio; suíte local passou. |
| P-01 — Partner persistido | `repos/partner/src/application/partner/commands/provision-partner.handler.ts`, `repos/partner/src/infrastructure/repositories/partner-prisma.directory.ts` | Provisionamento e consulta persistidos; concorrência corrigida e verificada com PostgreSQL/CLS reais. Aprovações iguais retornam a identidade vencedora; subjects diferentes recebem conflito de aplicação. ADR-009, itens 19–24. |
| 3 — criação | `repos/partner/src/application/operation/commands/create-establishment.handler.ts`, `repos/partner/src/application/bar/commands/create-bar.handler.ts`, migration `20260902010000_add_operation_and_bar` | Handlers transacionais, repositories e constraints presentes. Nove cenários de criação passaram com PostgreSQL/CLS reais em 2026-09-09; após a correção de P-01, os 14 testes de fundação/criação e os gates locais de partner passaram. |
| P-02 — receptor da relação | `provision-partner-seller.handler.ts`, `partner-seller-prisma.repository.ts`, `partner-seller-prisma.directory.ts`, migration `20260909010000_add_partner_seller_relation` | Recepção interna idempotente, consulta por par e wiring entregues; 6 testes PostgreSQL/CLS passaram. O contrato do produtor foi aprovado em 2026-10-12 e ainda não foi implementado. |
| P-02 produtor | ADR-009, itens 30–34; Passo P-02 produtor do plano | Especificado. Backoffice coordena e guarda `confirmationId`; payment devolve `sellerId` de cadastro criado ou reconhecido; partner reutiliza o receptor. Fundação de Seller em payment pendente. |
| 4 — seleção | `repos/partner/src/application/operation/operation.module.ts` | `SelectOperationSellerHandler` é a próxima entrega funcional, condicionada ao fechamento dos pré-requisitos. |
| P-03 → 5 — resolução e ativação | `repos/partner/src/domain/repositories/seller-resolution.gateway.ts`; `repos/contracts/proto/payment/v1/payment.proto` | Porta de domínio disponível. Entrega pendente: fundação de Seller/resolução em payment, cliente e handler de ativação. O contrato payment atual atende wallet/cartões. |
| P-04 → 6 — identidade e roster | `repos/partner/src/domain/repositories/worker-identity.gateway.ts`; `repos/contracts/proto/auth/v1/auth.proto`; `repos/partner/src/infrastructure/repositories/operation.mapper.ts` | Porta abstrata disponível. Entrega pendente: RPC de existência do subject, adapter e handlers de roster. O mapper atual reidrata `workers: []`; a persistência de Worker pertence ao Passo 6. |
| 7–9 — queries, transporte e fechamento | `repos/partner/src/infrastructure/entrypoint/entrypoint.module.ts` | Entrypoint vazio. Queries, gRPC/BFF e cenário E2E permanecem incrementos futuros; P-05 será exigido para a fronteira pública. |

## Próxima ação e dependências

1. Implementar somente o Passo P-02 produtor: a fundação síncrona de Seller em payment, que cria ou reconhece um cadastro e devolve `sellerId`, com negação e falha transitória sem identidade. O formato dos campos fiscais/IOPay é detalhado no início dessa implementação e permanece em payment. O backoffice, externo a este monorepo, é o coordenador já especificado; o receptor de partner já entregue é chamado só depois da confirmação persistida. O Passo 4 não entra nessa mesma entrega.
2. Com o produtor entregue e verificado, executar somente o Passo 4: seleção inicial, repetição idempotente e persistência atômica de Operation/event store/outbox. O domínio e o evento existentes são o ponto de partida.
3. Seguir a ordem do plano para P-03/Passo 5 e P-04/Passo 6. A escolha de uma etapa deve constar do próximo contrato de implementação.

## Rastreabilidade relevante

| Regras | Evidência atual / próxima entrega |
| --- | --- |
| R-001, R-115 | `partner-prisma.directory.ts` consulta Partner; `create-establishment.handler.ts` exige existência. Testes dos respectivos handlers/directory passaram. |
| R-010, R-021, R-071 | `create-establishment.handler.ts` coordena Operation e primeiro Bar; `create-bar.handler.ts` acrescenta Bar ao owner existente. Atomicidade real comprovada em `repos/partner/test/partner-foundation.integration.spec.ts`, com PostgreSQL e ClsPluginTransactional reais na chamada de fechamento do Passo 3. |
| R-110 | Handler verifica nome por Partner; `repos/partner/prisma/schema.prisma` declara unique `(partnerId, name)`; testes de handler e contrato de persistência passaram. |
| R-005, R-008, R-111 | Relação `1:N`, consulta por par e idempotência concorrente verificadas em `partner-seller.integration.spec.ts`; seleção pura testada em `operation.aggregate.spec.ts`. O produtor do onboarding está especificado (ADR-009, itens 30–34); a fundação de cadastro em payment e a seleção transacional são as próximas entregas. |
| R-113 | Transição testada em `bar.aggregate.spec.ts`; resolução real do Seller e ativação transacional aguardam P-03/Passo 5. |
| R-080, R-081, R-085, R-117 | Escopo, roles e transições testados em `operation.aggregate.spec.ts`; persistência e identidade externa aguardam P-04/Passo 6. |
| R-090, R-091 | Contratos do ADR preservam identidade em auth e Seller em payment. O cadastro do Seller ficou definido como operação de payment que devolve `sellerId`; a implementação e a resolução de cobrança (P-03) permanecem pendentes. |

## Validações da verificação anterior (2026-09-08)

- Comando: `bun run --cwd repos/partner test`.
- Resultado: **76 passaram, 13 pulados, 0 falhas**, 302 assertions, 19 arquivos, Bun 1.2.7.
- Os 13 cenários pulados estão em `repos/partner/test/partner-foundation.integration.spec.ts`; a execução depende de `PARTNER_TEST_ADMIN_DATABASE_URL`.
- Na verificação anterior, o runner usava banco fixo e limpeza destrutiva. A chamada de fechamento do Passo 3 substituiu esse procedimento por banco exclusivo aleatório preservado para inspeção; o runner exige `PARTNER_TEST_ADMIN_DATABASE_URL`.
- Lint, typecheck, build, validação Prisma, formatação e gates raiz ficam para revalidação do fechamento da etapa. Esta inspeção entrega documentação de continuidade.

## Cuidados para o próximo agente

- Preservar as alterações locais existentes: há trabalho pendente em vários serviços e toda a pasta `repos/partner` estava untracked na inspeção inicial desta conversa.
- Ler integralmente o docset canônico antes de código backend e emitir o contrato de implementação solicitado pelo usuário antes de editar.
- Tratar a persistência atual de roster como entrega do Passo 6: adaptar mapper/repository junto da tabela e dos handlers, preservando R-117.
- Manter as transações compartilhadas e o `eventId` entre event store/outbox ao implementar os passos 4–6.
- Os trechos de contexto inicial do plano/ADR descrevem o momento anterior ao scaffold; usar as evidências deste registro para o andamento, mantendo os documentos aprovados como fonte do modelo.
- Ao encerrar cada chamada, atualizar data, passo executado, arquivos, regras rastreáveis, testes e resultados, pressupostos, dependências e próximo incremento. Registrar gates como concluídos quando houver evidência correspondente.

## Registro da chamada anterior (2026-09-08)

Pedido atendido: conferir a hipótese de P-04 e criar continuidade para os próximos agentes. Resultado: posição identificada após o Passo 3, com P-02 como próxima dependência e P-04 reservado ao roster.

Alterações: este registro e referências no plano e no `AGENTS.md`. A chamada acrescenta rastreabilidade documental; as implementações de negócio permanecem no estado inspecionado. Testes adicionados/alterados: nenhum; foi executada a suíte existente.

## Registro desta chamada — 2026-09-09, P-02 receptor interno

### Arquivos alterados/adicionados

- `docs/adr/ADR-009-partner-operation-bar.md`: decisão aprovada e contrato do coordenador/receptor.
- `docs/partner/operation-bar-implementation-plan.md`: incremento P-02 explícito.
- `docs/partner/operation-bar-progress.md`: andamento e evidências desta chamada.
- `repos/partner/prisma/schema.prisma`: relação `PartnerSeller` com chave composta e FK.
- `repos/partner/prisma/migrations/20260909010000_add_partner_seller_relation/migration.sql`: tabela no schema partner.
- `repos/partner/src/domain/repositories/partner-seller.repository.ts`: porta de escrita confirmada.
- `repos/partner/src/application/partner/commands/provision-partner-seller.handler.ts`: recepção interna transacional, validação e retorno do par.
- `repos/partner/src/application/partner/commands/provision-partner-seller.handler.spec.ts`: 4 testes de fronteira e propagação de falhas.
- `repos/partner/src/application/partner/partner.module.ts`: registro do handler.
- `repos/partner/src/infrastructure/repositories/partner-seller-prisma.repository.ts`: inserção atômica idempotente.
- `repos/partner/src/infrastructure/repositories/partner-seller-prisma.directory.ts`: consulta por par na transação CLS.
- `repos/partner/src/infrastructure/repositories/partner-seller-prisma.spec.ts`: 3 testes de adapters.
- `repos/partner/src/infrastructure/infrastructure.module.ts`: providers, aliases e exports.
- `repos/partner/src/infrastructure/infrastructure.module.spec.ts`: verificação dos aliases adicionados.
- `repos/partner/test/partner-seller.integration.spec.ts`: 6 testes com PostgreSQL e CLS reais.

### Rastreabilidade e pressupostos

- R-005/R-111: chave composta permite vários Sellers por Partner; teste de cardinalidade e concorrência em PostgreSQL.
- R-008/R-111: `contains` consulta o par persistido; testes de isolamento, ausência e Partner obrigatório. A seleção na Operation pertence ao Passo 4.
- R-022/R-091: schema e teste de shape persistem somente IDs e timestamp da relação; Seller financeiro permanece em payment.
- O command interno recebe uma confirmação do coordenador confiável, como ocorre com a aprovação em P-01. `confirmationId` referencia a evidência persistente mantida pelo coordenador.
- Escolha técnica: o par é a chave de idempotência e a primeira confirmação/timestamp são preservados, inclusive quando uma repetição carrega outra referência de confirmação.
- A implementação exercita o receptor local; o produtor da confirmação em onboarding/payment e seu transporte autenticado ainda precisam de evidência de integração.
- Próximas entregas: integração real de P-02; Passo 4 seleção; P-03/Passo 5 resolução/ativação; Passo 8 transporte.

### Validações

- `bun run --cwd repos/partner test`: **83 passaram, 19 pulados, 0 falhas** (333 assertions). Os 19 pulados são 13 cenários anteriores e os 6 cenários P-02 executados separadamente.
- `PARTNER_SELLER_TEST_ADMIN_DATABASE_URL` + `bun test ./test/partner-seller.integration.spec.ts`, no diretório partner: **6 passaram, 0 falhas**, 26 assertions. Migrations aplicadas em banco novo; testes usam o `ClsPluginTransactional` real. Cobrem cardinalidade, isolamento, repetição/concorrência, FK, rollback, retry após falha e statement timeout real.
- Partner: lint, typecheck, build, Prisma validate e format:check passaram durante a execução.
- `bun run test` na raiz passou; cenários condicionados a banco seguem o resultado acima.
- `bun run format:check` na raiz encontrou pendência em `repos/order/src/application/saga/saga.module.ts`, arquivo preservado nesta etapa.
- `bun run lint` na raiz encontrou a mesma pendência de formatação em `repos/order/src/application/saga/saga.module.ts:42`.
- `bun run typecheck` na raiz encontrou TS1378 em `repos/kernel/src/infrastructure/rabbitmq/rabbitmq.service.spec.ts:107–109` (top-level await e configuração de module). O arquivo permanece no estado anterior a esta etapa.
- `bun run build` na raiz compilou kernel, contracts e todos os serviços backend, incluindo partner; parou em `repos/webclient/tsconfig.app.json:12` com TS5101 (`baseUrl` depreciado na versão instalada de TypeScript). A configuração do frontend permanece no estado anterior a esta etapa.

Ambiente: PostgreSQL 16 em container exclusivo `tap-p02-tests-20260909`, criado
para esta validação e parado ao terminar. A execução final preservou o banco
`tap_p02_5812c1bd343c4c549019a3f892ffec9f` para inspeção. O teste novo sempre cria
um banco com nome aleatório e o preserva. O runner de fundação foi atualizado
na chamada posterior do Passo 3, conforme o registro abaixo. A migration de P-02 foi aplicada
somente aos bancos exclusivos de teste desta chamada.


## Registro desta chamada — 2026-09-09, verificação do Passo 3

Etapa assumida a partir da próxima ação registrada: fechamento do Passo 3.
O contrato de implementação foi apresentado antes da inspeção de código e das
alterações. Packet, modelo aprovado e requisitos do passo foram preservados.

### Arquivos alterados

- `repos/partner/test/partner-foundation.integration.spec.ts`: ClsModule e
  ClsPluginTransactional reais, banco aleatório por execução, captura de erros
  após encerramento da transação e espera de todas as chamadas concorrentes.
  Acrescentado teste de igualdade exata de nome; ampliadas asserções de
  reidratação, estado inicial e eventos cadastrais. A corrida de nome agora
  sincroniza quatro consultas que observam o nome disponível e verifica P2002
  nas três escritas que perdem a disputa pela constraint.
- `repos/partner/test/run-partner-integration.ts`: exige configuração explícita
  do banco administrativo e preserva o banco exclusivo gerado pela suíte.
- `docs/partner/operation-bar-progress.md`: resultados e conflito do pré-requisito.

### Rastreabilidade

| Regras | Código existente verificado | Evidência de teste |
| --- | --- | --- |
| R-010/R-011/R-021/R-071 | `create-establishment.handler.ts`, `create-bar.handler.ts`, repositories Operation/Bar | criação com primeiro Bar, reidratação, rollback após salvar Bar e inclusão de Bar adicional; identidades distintas e cardinalidades verificadas |
| R-110 | `existsByPartnerAndName`, unique `Operation_partnerId_name_key` | nome repetido, mesmo nome entre Partners distintos, quatro transações disputando nome e novo teste de igualdade exata |
| R-115 | `PartnerPrismaDirectory.exists`, `CreateEstablishmentHandler` | Partner persistido aceito e Partner ausente preserva estado vazio |
| R-020/R-072 | `OperationKind`, `CreateEstablishmentCommand` | teste unitário existente de shape do command; teste de banco confirma ESTABLISHMENT |
| R-024/R-100 | factories de criação com UUIDs | fixtures com identidades dinâmicas; operações e Bars persistidos são consultados pelos IDs retornados |

### Conflito identificado e limite de aceite

O contrato P-01 (ADR-009, item 23) exige retorno idempotente para chamadas
concorrentes da mesma aprovação e subject. `PartnerPrismaRepository.save`
usa `upsert` com `update: {}`; o teste real revelou P2002 na disputa de
`onboardingApprovalId`. Na execução final, três de quatro chamadas retornaram
sucesso. A mesma falha apareceu na execução anterior desta chamada.

A correção de produção pertence a P-01. A suíte conserva a expectativa de
quatro sucessos, permitindo verificar a correção futura. A etapa atual
comprova os comportamentos de criação do Passo 3; o fechamento global dos
pré-requisitos continua pendente desse conflito.

### Resultados

- PostgreSQL 16, Bun 1.2.7, Prisma 7.9.1: `test:integration` executou **13
  testes aprovados e 1 falha**, 56 assertions. Os **9 cenários do Passo 3
  passaram**; a falha pertence à idempotência concorrente de P-01.
- Migrations aplicadas em banco novo pela suíte.
- `bun run test` em partner: **83 passaram, 20 pulados, 0 falhas**, 333
  assertions. Os testes condicionados ao banco são executados separadamente.
- Partner: lint, typecheck, build, Prisma validate e format:check passaram.
  O typecheck apontou inicialmente o literal de enum em uma asserção nova;
  a asserção passou a usar o enum de domínio e a verificação passou.

Ambiente desta chamada: container exclusivo `tap-step3-tests-20260909`;
banco da execução final `tap_step3_e8c475fc06d941b3bf51e662fb5a4c63`, preservado.
O container foi parado ao terminar a verificação.
Pressuposto: Partner provisionado pelo caso de uso interno aprovado de P-01.
Integração P-02 e implementação do Passo 4 seguem como incrementos próprios.


## Registro desta chamada — 2026-09-09, correção concorrente de P-01

Etapa autorizada: corrigir a idempotência concorrente de provisionamento de
Partner, conforme ADR-009, item 23. O contrato de implementação foi apresentado
antes da inspeção e alteração. O conflito registrado na chamada anterior está
resolvido pelos resultados abaixo.

### Arquivos alterados e rastreabilidade

- `repos/partner/src/infrastructure/repositories/partner-prisma.repository.ts`:
  `save` usa `createMany` com `skipDuplicates`, seguido de `findUniqueOrThrow`
  pela aprovação na mesma transação CLS. A inserção preserva a primeira linha
  e a consulta retorna sua identidade ao handler existente.
- `repos/partner/src/infrastructure/repositories/partner-prisma.repository.spec.ts`:
  teste atualizado para verificar reidratação da linha vencedora pela aprovação.
- `repos/partner/test/partner-foundation.integration.spec.ts`: cenários de
  concorrência sincronizam as consultas iniciais antes das escritas. Quatro
  chamadas iguais recebem o mesmo Partner; dois subjects diferentes disputam
  uma aprovação e o perdedor recebe `ConflictException`. Repetições posteriores
  preservam identidade, subject, aprovação e timestamps.
- `docs/partner/operation-bar-progress.md`: fechamento da correção e atualização
  da próxima ação.

R-001/R-115: a identidade de negócio persistida continua sendo a fonte de
existência de Partner; testes de provisionamento, directory e criação verificam
esse caminho. R-110: o Partner estável continua proprietário das Operations;
os cenários de criação por Partner passaram. A semântica exata da idempotência
é a decisão técnica do ADR-009, item 23, verificada pelos dois testes concorrentes
e pela repetição posterior. A regra de conflito continua em
`ProvisionPartnerHandler.assertSameSubject`.

### Validações e pressupostos

- `bun run test:integration` com PostgreSQL 16/CLS reais: **14 passaram, 0
  falhas**, 67 assertions; migrations aplicadas em banco novo.
- `bun run test` em partner: **83 passaram, 20 pulados, 0 falhas**, 334
  assertions. Os 14 cenários de fundação foram executados separadamente acima;
  os seis cenários de P-02 mantêm a evidência da chamada correspondente.
- Partner: lint, typecheck, Prisma validate, format:check e build passaram.
- Usa o isolamento padrão PostgreSQL READ COMMITTED do ambiente atual. A
  consulta posterior à inserção lê a aprovação vencedora após o commit da
  transação concorrente. O handler compartilha a transação com o repository.
- Banco preservado: `tap_step3_1c8cc10f258e46f19339ee593a8a5304`, no container
  exclusivo de testes `tap-step3-tests-20260909`, parado ao encerrar a chamada.

O incremento conclui a correção local de P-01 e resolve a pendência de validação
do Passo 3. A integração de produção P-02 continua como próxima etapa; o
Passo 4 acompanha seu fechamento. Transporte público pertence ao Passo 8.

## Registro desta chamada — 2026-09-09, gate de execução de P-02

### Seleção e resultado

Incremento candidato: integração de produção de P-02, por ser a próxima ação
registrada. A leitura do packet, modelo, plano, progresso, ADRs e docset canônico
identificou requisitos insuficientes para implementar seu produtor. O contrato
de verificação foi apresentado antes de inspecionar implementação. Nenhum passo
novo foi implementado ou marcado completo; o receptor local permanece entregue
com a evidência histórica já registrada.

### Estado inspecionado e rastreabilidade

- `git status --short --untracked-files=normal` confirmou trabalho local amplo,
  inclusive `repos/partner/` e `docs/partner/` untracked, além de alterações em
  payment, contracts, kernel, gateway e frontend. O trabalho existente foi preservado.
- `provision-partner-seller.handler.ts` exige Partner persistido, recebe os três
  IDs e chama a porta de escrita dentro de `@Transactional()` (R-008/R-091).
- `partner-seller-prisma.repository.ts` usa `createMany/skipDuplicates`;
  `partner-seller-prisma.directory.ts` consulta o par exato via CLS. O schema
  partner contém chave composta e FK para Partner (R-005/R-008/R-111).
- R-022/R-091: a relação contém referências e timestamp. O schema de payment
  contém Payment, wallet/cartões e infraestrutura; não contém model Seller.
  `repos/contracts/proto/payment/v1/payment.proto` oferece somente RPCs de
  wallet/cartões; não oferece criação/validação do Seller para um Partner.
- Busca por `ProvisionPartnerSeller`, `confirmationId`, `class Seller`,
  `model Seller` e `Onboarding` em fontes TS/proto/Prisma de `repos/`, excluindo
  generated, encontrou receptor, registro do handler e testes, sem produtor de
  confirmação de onboarding. Esse resultado tem o escopo do monorepo inspecionado;
  não afirma ausência de um backoffice externo.
- Não foi encontrada contradição do receptor com o modelo aprovado nos pontos
  inspecionados. A lacuna está na especificação e implementação da dependência
  produtora de P-02; P-03 também depende da fundação de Seller.

### Validação desta chamada

- Em `repos/partner`: `bun test ./src/application/partner/commands/provision-partner-seller.handler.spec.ts ./src/infrastructure/repositories/partner-seller-prisma.spec.ts`:
  **7 passaram, 0 falhas, 28 assertions**, Bun 1.2.7.
- São testes com doubles: verificam encaminhamento dos IDs, Partner obrigatório,
  consulta por par, escrita idempotente solicitada ao adapter e propagação de
  erros técnicos. Não comprovam confirmação de payment nem integração real.
- Nenhum teste adicionado ou alterado. PostgreSQL/CLS não foi reexecutado;
  a suíte correspondente requer `PARTNER_SELLER_TEST_ADMIN_DATABASE_URL` e banco
  administrativo que permita criar banco exclusivo. Mantida a evidência histórica
  dos seis cenários, sem estendê-la ao produtor.
- Integração coordenador/payment não executável enquanto faltam os componentes
  e o contrato aprovado. Lint, typecheck, build e gates raiz não reexecutados:
  esta chamada alterou somente documentação.
- Duas leituras iniciais usaram caminho relativo à raiz com cwd em partner e
  falharam por caminho inexistente; foram repetidas corretamente na raiz.

### Arquivo alterado, decisões pendentes e próximo incremento

Somente `docs/partner/operation-bar-progress.md` foi alterado nesta chamada.
Pressuposto mantido: a ordem da próxima ação registrada continua válida; a
conclusão local do receptor não autoriza antecipar o Passo 4 neste pedido.

A decisão necessária é: qual componente executa o coordenador e guarda a
evidência, e qual fluxo/contrato de payment confirma o Seller para aquele Partner
(criação ou validação de cadastro existente, fonte dos dados e critério de
confirmação). O detalhamento deve cobrir persistência da evidência e retomada
idempotente, mantendo a identidade do par e os erros transitórios separados de
negação. O BFF permanece transporte fino conforme ADR-006.

Próxima ação: esclarecer essas decisões com o usuário, registrá-las no ADR-009
e em um incremento executável do plano pertencente à integração de P-02.
Depois de sua entrega/verificação, executar somente o Passo 4. Resolução e
ativação permanecem em P-03/Passo 5, identidade/roster em P-04/Passo 6 e transporte
autenticado em Passo 8. Nenhum requisito dessas etapas foi inferido nesta chamada.

## Registro desta chamada — 2026-10-12, especificação do produtor de P-02

O usuário confirmou o desenho proposto: o mesmo backoffice que aprova o Partner
conduz o vínculo com o Seller; payment confirma o cadastro e devolve `sellerId`;
partner só grava o par depois dessa confirmação. Aptidão para cobrança não faz
parte deste passo.

### Arquivos alterados

- `docs/adr/ADR-009-partner-operation-bar.md`: itens 30–34, ajuste do item 25
  e do item 29, e alternativas rejeitadas do produtor.
- `docs/partner/operation-bar-implementation-plan.md`: Passo P-02 produtor na
  ordem de execução e dependência explícita do Passo 4.
- `docs/partner/operation-bar-progress.md`: ponto de continuidade, evidências
  e próxima ação.

### Decisão registrada

- Coordenador e evidência: backoffice administrativo, externo a este monorepo.
- Origem dos dados: o backoffice pede o cadastro e já tem o `partnerId`; o
  payload fiscal/bancário fica em payment. O formato IOPay será detalhado
  quando a fundação de Seller for implementada.
- Critério de confirmação: `sellerId` de cadastro criado ou reconhecido.
- Erros: negação não chama partner; falha transitória é repetida pelo
  backoffice; a mesma confirmação devolve o mesmo `sellerId`.
- Gateway permanece transporte fino, exposto no Passo 8.

Nenhum código de produção foi alterado. Testes não foram reexecutados. A
próxima implementação é somente o Passo P-02 produtor.
