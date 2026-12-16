# Plano de implementação — Operation + Bar (`ESTABLISHMENT`)

Status: **pronto para execução incremental, condicionado aos gates P-01 a P-05**.

Andamento verificado e instruções de continuidade: [`operation-bar-progress.md`](./operation-bar-progress.md). Consulte esse registro para identificar o próximo incremento e suas dependências antes de selecionar uma etapa.

Este plano entrega a primeira fatia vertical de `Operation` + `Bar`, exclusivamente para `ESTABLISHMENT`. Ele não implementa `EVENT`, Ticketing, convite, ingresso, check-in, Promoter, Ficha, Order, catálogo, pagamento ou credenciais.

## 1. Fontes, limite e observação de entrada

Fontes efetivamente disponíveis e usadas:

- [`operation-bar.packet.md`](./operation-bar.packet.md);
- [`operation-bar-domain-model.md`](./operation-bar-domain-model.md);
- docset canônico de write-models em [`repos/order/docs/`](../../repos/order/docs/README.md);
- ADRs aceitos e a receita de novo serviço participante;
- catálogo validado e manifesto somente para conferir a redação/rastreabilidade das regras citadas pelo packet.

`domain-review.md` não existe no workspace nem no histórico Git disponível. O prompt declara que o modelo já foi validado; portanto, este plano toma a validação final de `operation-bar-domain-model.md` como baseline. Se `domain-review.md` aparecer depois e contradisser uma decisão deste plano, a execução deve parar no próximo gate e reconciliar primeiro o plano/ADR. Nenhuma conclusão abaixo é atribuída ao review ausente.

### Resultado funcional da fatia

Ao final, deve ser possível:

1. criar uma `Operation` `ESTABLISHMENT` para um Partner existente, já com seu primeiro Bar;
2. criar Bars adicionais sob a mesma Operation sem criar outra Operation;
3. consultar a Operation e seus Bars;
4. selecionar, uma única vez nesta fatia, um Seller já relacionado ao Partner;
5. ativar um Bar para cobrança somente quando o Seller da Operation dona for resolvível em payment;
6. manter um roster de Workers na Operation, com as cinco roles fechadas;
7. ativar/desativar o acesso operacional e verificar autorização por Operation/role;
8. acessar os casos de uso pelo `api-gateway` via gRPC para o serviço de domínio;
9. observar os fatos de Seller selecionado, Bar ativado e acesso de Worker ativado/desativado via outbox.

Não faz parte do resultado: vender, gerar/ler Ficha, cobrar, manter oferta, anexar Bar a EVENT ou validar Ticket.

## 2. Gates externos obrigatórios

O domínio validado trata Partner como outro aggregate slice do contexto `partner` e Seller/Auth como contextos externos. O repositório atual ainda não contém essas capacidades. Não usar adapters de produção que retornem sempre `true`, dados de `.env`, IDs fixos ou fixtures para contornar os gates.

| Gate | Capacidade exigida | Primeiro passo bloqueado | Regra relacionada |
| --- | --- | --- | --- |
| **P-01 — Partner foundation** | `PartnerDirectory.exists(partnerId)` sobre Partner persistido; o ID não pode ser aceito apenas por ser não vazio. | Passo 3 | R-001, R-115 |
| **P-02 — Partner–Seller relation** | `PartnerSellerDirectory.contains(partnerId, sellerId)` sobre a relação de negócio mantida por partner. | Passo 4 | R-008, R-111 |
| **P-03 — Seller resolution** | payment expõe resolução síncrona de Seller e distingue resolvível de ausente/inválido. | Passo 5 | R-059, R-091, R-113 |
| **P-04 — Worker identity** | auth fornece/valida um `authSubjectId` opaco para o vínculo Worker; partner não cria credencial. | Passo 6 | R-080, R-090, R-117 |
| **P-05 — Partner actor claim** | o BFF consegue derivar o `partnerId` autenticado; mutations de gestão não confiam em `partnerId` arbitrário enviado pelo cliente. | Passo 8 | R-084, R-090 |

P-01 pertence à fundação de onboarding de Partner e sua implementação está
detalhada no Passo P-01 deste plano. O receptor de P-02 está entregue; o
Passo 4 continua bloqueado até a fundação de cadastro de Seller em payment e
a sequência do backoffice descritas no Passo P-02 produtor. P-03 preserva a
aptidão de cobrança e o cadastro fiscal/IOPay Seller em payment. P-04/P-05
preservam JWT e credenciais em auth.

## 3. Cápsula de regras para o agente executor

Esta seção torna o plano executável sem abrir o catálogo completo.

### Operation e Bar

- **R-001:** Partner é a pessoa física contratante/Owner legado e é o proprietário de negócio das Operations.
- **R-010:** Shop legado corresponde somente a Bar; criar Bar exige uma Operation existente e nunca cria uma Operation implicitamente.
- **R-011:** a hierarquia alvo é Partner `1:N` Operations; `Store` não é agregado e Shop é Bar.
- **R-020 (compatibilidade, não implementação):** `EVENT` é um kind futuro de Operation, sempre de um Partner, com Ticketing opcional e `0..N` Bars.
- **R-021:** `ESTABLISHMENT` é a Operation permanente que possui `1..N` Bars; Shop não é `Operation + Bar` como um único conceito.
- **R-023:** não existe no v1 gate geral de horário ou estado aberto/fechado para Ficha/consumo.
- **R-024/R-100:** nenhum comportamento depende de IDs, CPF, access code, owner ou blacklist hardcoded.
- **R-070:** consumo em Bar nunca ganha `requiresValidTicket` nem outra precondição de Ticket.
- **R-071:** `ESTABLISHMENT` possui `1..N` Bars e não possui Ticketing.
- **R-110:** Partner possui `N` Operations; o nome é único dentro do Partner, inclusive entre kinds.
- **R-115:** toda Operation pertence a um Partner existente; Operation sem Partner é recusada.

### Seller e ativação do Bar

- **R-005:** o teto legado de um único Seller PF por Partner é rejeitado; a relação Partner–Seller precisa suportar `1:N`.
- **R-008:** Partner mantém relações com Sellers, Operation seleciona `sellerId` e Bars usam a seleção da Operation dona; criar Seller é responsabilidade de payment.
- **R-022:** `Store` não representa recebimento; partner guarda somente relações/referências necessárias e payment possui Seller.
- **R-059:** cobrança exige Seller resolvível; o enforcement financeiro permanece em payment.
- **R-091:** Seller IOPay e detalhes financeiros pertencem a payment; partner guarda somente `sellerId` e relações decididas.
- **R-111:** Partner pode ter vários Sellers; cada Operation seleciona um; Bar herda o Seller da Operation dona.
- **R-113:** Bar só pode ser ativado para cobrança se o Seller da Operation dona for resolvível.

### Roster e autorização

- **R-057/R-058:** `CASHIER` pertence ao v1 e pode iniciar o fluxo presencial; Ficha/venda continuam em order, e pulseira futura não prova Ticket.
- **R-080:** roster e acesso de Worker são escopados à Operation; credencial/JWT ficam em auth.
- **R-081:** roles válidas são somente `READER`, `MOUNTER`, `CASHIER`, `MANAGER` e `DOORMAN`.
- **R-082:** existe um único Worker por vínculo de Operation; não há modelos separados por loja/festa e a falha legada de expiração não vira regra.
- **R-083 (fora da fatia):** Promoter pertence a Ticketing e não é Worker.
- **R-084:** Partner é ator de gestão, mas não se torna Worker automaticamente.
- **R-085:** `READER` lê Ficha; `MOUNTER` atua na entrega pós-pagamento; `CASHIER` inicia venda/Ficha presencial; `MANAGER` gere Operation/roster; `DOORMAN` reserva a futura interface de check-in.
- **R-090:** identidade, credenciais, OTP/Google e JWT pertencem a auth.
- **R-092:** Ficha, Order, leitura, venda, saga e montagem pertencem a order; partner fornece apenas escopo/role/contexto.
- **R-117:** Worker pertence a exatamente uma Operation; apenas Worker ativo e com role compatível é autorizado; o roster aplicável ao Bar é o da Operation dona.

### Fronteiras e compatibilidade futura

- **R-050/R-093:** Bar fornece identidade estável; SKU, preço, estoque, disponibilidade e oferta pertencem a inventory.
- **R-051:** catálogo é associado ao Bar e não deve ser copiado para EVENT.
- **R-053/R-054:** gerar Ficha é pré-cobrança pertencente a order; em EVENT futuro também não exige Ticket.
- **R-055/R-056:** somente a leitura da Ficha cria Order/dispara cobrança em order/payment, usando o Seller da Operation dona do Bar.
- **R-012:** EVENT solta/ligada somente a AccessUser é proibida; sua criação fica para a fatia futura.
- **R-072/R-112:** EVENT futura pode ter `0..N` Bars próprios/anexados e Ticketing opcional.
- **R-073:** fica apenas o fato futuro “EVENT anexa Bar”; a estrutura legada `party_shop` não é requisito.
- **R-114:** `requiresInvite` pertence somente ao Ticketing futuro e convite não é Ticket.
- **R-116:** anexo futuro não transfere owner, Seller, catálogo ou roster do Bar.

Nenhuma tabela, mutation, command ou estado dessas capacidades futuras é implementado nesta fatia. O único efeito atual é não fechar o modelo contra `OperationKind.EVENT` e continuar resolvendo Seller/roster pelo dono do Bar.

## 4. Registro de decisões arquiteturais

Cada item abaixo não é imposto diretamente por uma R-XXX e deve aparecer no ADR do Passo 0 antes de código de produção.

1. **ARCHITECTURAL DECISION — novo serviço:** criar `repos/partner` como bounded-context service dono de Partner/Operation/Bar/roster, sem colocar domínio no `api-gateway`, `order`, `auth` ou `payment`.
2. **ARCHITECTURAL DECISION — estilo híbrido:** comandos/queries chegam sincronamente por gRPC; fatos de domínio selecionados saem por Transactional Outbox. O serviço não participa da saga de Order.
3. **ARCHITECTURAL DECISION — portas:** HTTP/GraphQL de health/dev em `4007`, gRPC em `50055`, schema PostgreSQL local `partner` e producer `partner-service`.
4. **ARCHITECTURAL DECISION — stream genérico:** usar `PartnerDomainEvent` sem FK rígida para um aggregate específico, discriminado por `aggregateType`, pois Operation e Bar emitem fatos pelo mesmo delegate do kernel.
5. **ARCHITECTURAL DECISION — sem inbound assíncrono:** não criar consumer nem `ProcessedInboundEvent` nesta fatia; Seller e identidade são resolvidos por portas síncronas. Se um consumer for adicionado depois, dedupe por `eventId` passa a ser obrigatório.
6. **ARCHITECTURAL DECISION — primeiro Bar atômico:** `CreateEstablishment` coordena explicitamente `Operation.createEstablishment` e `Bar.create` na mesma transação, retornando ambos os IDs. Isso satisfaz `1..N` sem tornar Bar entidade interna nem fazer `CreateBar` criar Operation.
7. **ARCHITECTURAL DECISION — comparação de nome:** até existir regra lexical, persistir o nome fornecido, recusar ausente/vazio e aplicar unicidade por igualdade exata de banco em `(partnerId, name)`; não aplicar case-folding, slug ou limite inventado.
8. **ARCHITECTURAL DECISION — EVENT reservado:** o enum de domínio/Prisma/contrato conhece `EVENT`, mas nenhum input público aceita escolher kind; o único command de criação fixa `ESTABLISHMENT`.
9. **ARCHITECTURAL DECISION — sem eventos cadastrais:** não emitir `OperationCreated` nem `BarCreated`, seguindo o modelo validado, que não encontrou reação de negócio para esses CRUDs. Esses handlers síncronos não retornam `correlationId` vazio/artificial.
10. **ARCHITECTURAL DECISION — seleção inicial de Seller:** permitir primeira seleção; repetir o mesmo `sellerId` é idempotente; tentar trocar para outro Seller é recusado até requisitos de substituição/efeitos sobre Bars ativos serem definidos.
11. **ARCHITECTURAL DECISION — estado mínimo do Bar:** persistir apenas `NOT_ACTIVATED_FOR_CHARGING` e `ACTIVATED_FOR_CHARGING`; não criar aberto/fechado, desativação, arquivamento ou reativação.
12. **ARCHITECTURAL DECISION — estado mínimo do Worker:** Worker entra no roster como `INACTIVE` e só depois é ativado; persistir somente `INACTIVE`/`ACTIVE`; não criar expiração, remoção ou outros estados.
13. **ARCHITECTURAL DECISION — identidade de Worker:** `authSubjectId` é opaco e não recebe constraint global de unicidade nesta fatia, pois não está decidido se a mesma pessoa pode ter vínculos distintos em várias Operations.
14. **ARCHITECTURAL DECISION — eventos publicados:** `operation.seller-selected`, `bar.activated-for-charging`, `operation.worker-access-activated` e `operation.worker-access-deactivated`, todos versão 1. Não criar evento para mudança de Seller.
15. **ARCHITECTURAL DECISION — autorização como query:** expor uma query síncrona que retorna decisão + contexto, sem executar Ficha, venda, entrega ou check-in.
16. **ARCHITECTURAL DECISION — identidade no BFF:** `partnerId` de mutations de gestão vem da sessão/claim validada, nunca do input público. Operações internas entre serviços podem receber IDs explícitos em contrato autenticado de serviço.
17. **ARCHITECTURAL DECISION — idempotência de estado:** repetir a mesma seleção de Seller, ativação de Bar ou ativação/desativação já efetiva de Worker é no-op bem-sucedido e não emite novo evento.
18. **ARCHITECTURAL DECISION — mapeamento relacional:** Operation, Bar e OperationWorker são tabelas separadas; FKs preservam owner/roster e não mudam as fronteiras de aggregate definidas pelo domínio.

## 5. Ordem de execução

| Passo | Incremento verificável | Gate principal |
| --- | --- | --- |
| 0 | ADR e contratos de dependência fechados | nenhum código antes do aceite |
| 1 | serviço `partner` sobe, migra infraestrutura e passa nos gates | ADR aceito |
| 2 | domínio puro de Operation, Bar, Seller selection, roster e autorização | Passo 1 |
| P-01 | fundação persistida de Partner e directory local verificável | contrato de provisionamento de Partner aprovado |
| 3 | criar ESTABLISHMENT + primeiro Bar e adicionar Bar | Passo P-01 |
| P-02 produtor | cadastro ou reconhecimento de Seller em payment e sequência do backoffice coordenador | ADR-009, itens 30–34 |
| 4 | selecionar Seller da Operation | P-02, incluindo o produtor |
| 5 | ativar Bar usando Seller resolvível do dono | P-03 |
| 6 | manter e ativar/desativar roster | P-04 |
| 7 | consultas e decisão de autorização/contexto operacional | Passos 3–6 |
| 8 | contrato gRPC completo e BFF GraphQL | P-05 |
| 9 | E2E, observabilidade, documentação e gates raiz | todos |

Cada passo deve entrar como mudança revisável separada. Não iniciar o próximo enquanto os critérios do atual não estiverem verdes.

## Passo 0 — Fechar a arquitetura e os contratos de pré-requisito

### Objetivo

Registrar antes do código a fronteira do novo serviço, o estilo híbrido, a criação atômica do primeiro Bar, o event store genérico e os contratos P-01 a P-05.

### Conceitos de domínio afetados

Bounded context `partner`; Partner externo ao aggregate Operation; Operation; Bar; Seller; Worker; fronteiras com auth/payment/order/inventory.

### Regras R-XXX implementadas

Nenhuma regra de comportamento é implementada neste passo. O ADR deve registrar como restrições R-010, R-021, R-071, R-090, R-091, R-092, R-093, R-110, R-113, R-115 e R-117, sem transformá-las em decisões técnicas implícitas.

### Dependências

- catálogo `Status: validado`;
- packet/modelo desta pasta;
- ADR-001, ADR-004, ADR-005, ADR-006, ADR-007 e ADR-008;
- confirmação do owner de P-01 a P-05 e dos nomes/semântica de seus contratos.

### Arquivos/módulos provavelmente envolvidos

- `docs/adr/ADR-009-partner-operation-bar.md`;
- `docs/adr/README.md`;
- este plano, se o ADR alterar alguma decisão;
- `docs/servicos-e-eventos.md` somente para registrar o serviço planejado, ainda sem afirmar eventos implantados.

### Mudanças de persistência

Nenhuma. O ADR deve apenas registrar que `partner` terá schema próprio e não fará join cross-schema.

### Casos de uso de aplicação

Nenhum.

### Portas/adapters

Especificar assinaturas sem implementação:

- `PartnerDirectory.exists(partnerId)`;
- `PartnerSellerDirectory.contains(partnerId, sellerId)`;
- `SellerResolutionGateway.resolve(sellerId)`;
- `WorkerIdentityGateway.exists(authSubjectId)`;
- `OperationRepository` e `BarRepository` como abstract classes.

### Testes de domínio

Não aplicável.

### Testes de integração

Revisão documental: cada porta deve ter owner, protocolo, erro “não encontrado”, erro transitório e política de timeout definidos. Não aceitar booleano ambíguo para falha de rede.

### Critérios de aceite

- ADR aceito e indexado antes de criar `repos/partner`;
- decisões arquiteturais 1–16 confirmadas ou substituídas explicitamente;
- P-01 a P-05 têm owner e contrato, sem adapter fake de produção;
- ADR afirma que Ticketing não faz parte da fatia;
- nenhuma decisão do ADR contradiz o modelo validado.

## Passo 1 — Scaffold verificável do serviço `partner`

### Objetivo

Criar um membro de workspace que inicia, conecta ao schema `partner`, expõe health e possui o scaffolding de outbox/event store necessário aos fatos futuros, sem ainda implementar Operation/Bar.

### Conceitos de domínio afetados

Nenhum aggregate. Apenas a fronteira física do bounded context.

### Regras R-XXX implementadas

Nenhuma regra de negócio. O isolamento prepara R-090 a R-093; a ausência de domínio no gateway preserva ADR-006.

### Dependências

- Passo 0 aceito;
- `@tap/kernel` e padrão de `repos/inventory`;
- Postgres/RabbitMQ do ambiente local.

### Arquivos/módulos provavelmente envolvidos

- `repos/partner/package.json`, `tsconfig*.json`, `nest-cli.json`, `eslint.config.mjs`, `.prettierrc`, `.env.example`;
- `repos/partner/prisma/schema.prisma` e migration `init_partner_infrastructure`;
- `repos/partner/src/@core/main.ts`, `app.module.ts`, `health.resolver.ts`;
- `repos/partner/src/infrastructure/prisma/prisma-kernel.module.ts`;
- `repos/partner/src/infrastructure/infrastructure.module.ts`;
- `repos/partner/src/application/application.module.ts`;
- `repos/partner/src/infrastructure/entrypoint/entrypoint.module.ts`;
- `repos/kernel/src/infrastructure/prisma/prisma.tokens.ts` (`partnerDomainEvent`);
- root `package.json`, `scripts/dev-all.ts`, `scripts/db-migrate.sh`, `.github/workflows/ci.yml`, `AGENTS.md` e `.cursor/rules/events-overview.mdc`.

### Mudanças de persistência

- schema `partner`;
- `PartnerDomainEvent` genérico, sem FK para Operation/Bar, com unique de versão por aggregate;
- `MessageOutbox` e `OutboxStatus` compatíveis com kernel;
- não criar `ProcessedInboundEvent` enquanto não houver consumer;
- não criar modelos `Store`, `Shop`, `Party`, Ticketing ou catálogo.

### Casos de uso de aplicação

Somente health/startup.

### Portas/adapters

- wiring de `PrismaDomainEventStore`, `PrismaOutbox`, `OutboxModule`, `RabbitmqModule` via kernel;
- `DOMAIN_EVENT_DELEGATE = 'partnerDomainEvent'`;
- nenhuma porta de domínio concreta ainda.

### Testes de domínio

Não aplicável.

### Testes de integração

- `prisma validate` e aplicação da migration em schema de teste;
- health retorna Postgres/RabbitMQ conforme padrão do projeto;
- app inicia com portas configuráveis;
- teste estrutural confirma que o outbox usa o delegate do serviço, sem copiar kernel.

### Critérios de aceite

- `bun install` foi executado somente na raiz e não existe lockfile local;
- `bun run --cwd repos/partner lint`, `typecheck`, `build` e `test` passam;
- agregadores raiz incluem partner na ordem correta;
- porta default `4007`, gRPC reservado `50055`, inspect `9235` e schema `partner` estão documentados como **ARCHITECTURAL DECISION**;
- nenhum arquivo gerado foi editado/commitado manualmente;
- nenhum domínio de Ticketing foi criado.

## Passo 2 — Implementar o domínio puro de Operation, Bar e roster

### Objetivo

Codificar o modelo validado sem Nest/Prisma: dois aggregate roots separados, Worker interno a Operation, enums/VOs, transições e autorização funcional.

### Conceitos de domínio afetados

`Operation`, `OperationName`, `OperationKind`, `Bar`, `ChargeActivationStatus`, `Worker`, `WorkerRole`, `WorkerAccessStatus`, `OperationalAction`, IDs externos opacos.

### Regras R-XXX implementadas

- R-010/R-021: Bar tem `ownerOperationId` obrigatório e é aggregate distinto;
- R-020/R-071/R-072: enum preserva ambos os kinds, mas factory pública desta fatia cria somente `ESTABLISHMENT` e não contém Ticketing;
- R-023/R-070: nenhum estado aberto/fechado ou gate de Ticket;
- R-080/R-081/R-082/R-084/R-085/R-117: roster por Operation, roles fechadas, Partner não inserido, ativo obrigatório e mapeamento ação/role;
- R-110/R-115: Operation exige `partnerId` e nome; existência/unicidade ficam para portas/caso de uso;
- R-111/R-113: Operation contém `sellerId?`; Bar não contém Seller e só transita para ativado diante de resolução positiva fornecida ao domínio;
- R-050/R-090/R-091/R-092/R-093: nenhum modelo externo é incorporado.

### Dependências

- Passo 1;
- `Id`, `AggregateRoot`, `Entity`, `ValueObject`, `ToJSON` e `DomainEvent` de `@tap/kernel/domain`;
- decisões de estados mínimos do Passo 0.

### Arquivos/módulos provavelmente envolvidos

- `repos/partner/src/domain/model/operation.aggregate.ts`;
- `operation-name.ts`, `operation-kind.enum.ts`;
- `worker.entity.ts`, `worker-role.enum.ts`, `worker-access-status.enum.ts`, `operational-action.enum.ts`;
- `bar.aggregate.ts`, `charge-activation-status.enum.ts`;
- `src/domain/events/routing-keys.ts` e os quatro pares `*.event.ts`/`*.payload.ts` aprovados na decisão 14;
- specs ao lado dos aggregates;
- portas em `src/domain/repositories/` como abstract classes, sem adapters.

### Mudanças de persistência

Nenhuma neste passo.

### Casos de uso de aplicação

Nenhum handler. Definir apenas a API de domínio que os handlers chamarão:

- `Operation.createEstablishment(...)`;
- `Operation.selectInitialSeller(...)`;
- `Operation.addWorker(...)`, `activateWorker(...)`, `deactivateWorker(...)`, `changeWorkerRole(...)`, `authorize(...)`;
- `Bar.create(...)`, `activateForCharging(...)`;
- `fromJSON`, `toJSON` e `pullDomainEvents` nos roots.

### Portas/adapters

Portas puras:

- `OperationRepository`;
- `BarRepository`;
- `PartnerDirectory`;
- `PartnerSellerDirectory`;
- `SellerResolutionGateway`;
- `WorkerIdentityGateway`.

Nenhum adapter técnico.

### Testes de domínio

- Operation nunca nasce sem `partnerId`/nome;
- factory desta fatia sempre gera `ESTABLISHMENT`; não existe factory de EVENT;
- Bar exige owner e nunca cria/muta Operation;
- Seller só pode ser selecionado inicialmente; mesma seleção é idempotente; troca é recusada;
- Bar não ativa sem prova explícita de Seller resolvível e ativação repetida é idempotente;
- roles aceitas são exatamente as cinco; Promoter é rejeitado/ausente;
- Worker novo é `INACTIVE`; inativo nunca autoriza;
- matriz role → action cobre as cinco roles;
- Worker de Operation A não autoriza ação em Operation B;
- Partner não aparece automaticamente no roster;
- serialização/reidratação não emite eventos e mantém invariantes.

### Testes de integração

Nenhum; este passo deve rodar sem Nest, banco ou mocks de infraestrutura.

### Critérios de aceite

- testes puros passam isoladamente;
- `src/domain/**` não importa Nest, Prisma, RabbitMQ, application ou infrastructure;
- nenhum campo de catálogo, Ficha, Order, credencial, Ticketing ou Seller financeiro existe nos aggregates;
- Bar não possui `sellerId`, Worker ou catálogo;
- Operation não possui coleção de Bars em seu estado agregado.

## Passo P-01 — Fundação persistida de Partner

### Objetivo

Entregar a identidade persistida da pessoa contratante no slice Partner e um
`PartnerDirectory` local capaz de confirmar essa identidade no schema
`partner`. O incremento transforma o contrato P-01 em capacidade verificável e
libera a criação de Operations para um Partner confirmado.

### Conceitos de domínio afetados

`Partner`, `PartnerId`, propriedade Partner → Operations e fronteira de
onboarding do contratante.

### Regras R-XXX implementadas

- R-001: Partner representa a pessoa física contratante correspondente ao Owner
  legado;
- R-110: a identidade persistida prepara a propriedade `1:N` de Operations;
- R-115: `PartnerDirectory.exists(partnerId)` confirma o proprietário antes da
  criação de qualquer Operation;
- R-084: Partner permanece ator de gestão distinto do Worker operacional;
- R-090: Auth continua dono de identidade autenticável, credenciais, sessão e
  JWT; o slice Partner mantém somente sua identidade de negócio;
- R-024/R-100: `partnerId` é opaco e o provisionamento usa dados do fluxo de
  onboarding; decisões de negócio derivam das relações persistidas, enquanto
  IDs, CPF, access code e configuração permanecem dados de fronteira.

### Decisão de entrada para execução

As regras aprovadas definem quem é o Partner e sua responsabilidade sobre
Operations. O mecanismo de provisionamento e a cardinalidade entre Partner e a
identidade de Auth aguardam definição explícita. Antes do código de produção
deste passo, o owner do onboarding deve aprovar e registrar:

1. qual fluxo confirma que a pessoa passou a ser contratante;
2. qual componente solicita o provisionamento no slice Partner;
3. como esse fluxo transporta a identidade opaca de Auth;
4. qual cardinalidade liga essa identidade autenticável ao Partner;
5. como o `partnerId` confirmado ficará disponível para a futura claim P-05.

Essa decisão complementa o ADR-009. Ela define somente o onboarding de Partner
e preserva as fronteiras já aceitas de Auth, Operation, Worker e Seller.

### Dependências

- Passo 1 concluído;
- contrato P-01 do ADR-009;
- decisão de entrada acima aceita e registrada;
- Prisma/CLS do serviço `partner` configurados;
- budget de statement/transação de 5 s definido pelo ADR-009.

O Passo 2 pode evoluir em paralelo em uma mudança separada, pois o domínio puro
de Operation/Bar depende apenas das primitivas e portas já aprovadas. O Passo 3
aguarda a conclusão deste incremento.

### Arquivos/módulos provavelmente envolvidos

- complemento de onboarding em `docs/adr/ADR-009-partner-operation-bar.md`;
- `repos/partner/prisma/schema.prisma` e migration
  `add_partner_foundation`;
- `src/domain/model/partner.aggregate.ts`;
- `src/domain/repositories/partner.repository.ts`;
- `src/infrastructure/repositories/partner.mapper.ts`;
- `src/infrastructure/repositories/partner-prisma.repository.ts`;
- `src/infrastructure/repositories/partner-prisma.directory.ts`;
- wiring em `src/infrastructure/infrastructure.module.ts`;
- caso de uso de provisionamento e seu módulo, conforme o contrato de onboarding
  aprovado;
- specs puros, de adapter e de integração.

### Mudanças de persistência

- `Partner(id, createdAt, updatedAt)` como identidade mínima de negócio já
  sustentada pelas regras disponíveis;
- `id` opaco, estável e protegido por chave primária;
- campos de associação com Auth seguem exatamente a decisão de entrada aprovada;
- o schema continua local ao contexto `partner`, com integração entre contextos
  por identificadores e contratos explícitos.

Atributos pessoais, fiscais e financeiros entram somente quando uma regra de
negócio do slice responsável os definir. O estado mínimo deste passo sustenta a
existência e a propriedade usadas por Operation.

### Casos de uso de aplicação

- provisionar a identidade de Partner a partir do fluxo de onboarding aprovado;
- retornar o `partnerId` estável ao coordenador desse fluxo;
- tratar repetição segundo a chave de idempotência definida pelo contrato de
  onboarding;
- executar toda escrita em handler `@Transactional()`;
- produzir resultado síncrono, correspondente às reações de negócio aprovadas
  para a fundação atual.

O nome e a assinatura finais do command acompanham a decisão de entrada e
expressam o ator e a cardinalidade aprovados.

### Portas/adapters

- `PartnerRepository.save`, `findById` e a consulta de idempotência requerida
  pelo onboarding aprovado;
- `PartnerDirectory.exists(partnerId)` implementado por adapter Prisma local;
- adapters de escrita e consulta usam `TransactionHost` para participar da
  transação CLS vigente;
- wiring por classes abstratas e `useExisting` no `InfrastructureModule`;
- `false` representa somente ausência confirmada; erro de banco e timeout
  propagam a classificação transitória definida no ADR-009.

### Testes de domínio

- a criação recebe uma identidade opaca válida e preserva esse valor na
  serialização;
- a reidratação mantém a mesma identidade e começa com a coleção de eventos
  pendentes vazia;
- o estado do Partner contém somente dados autorizados pela decisão de entrada;
- Partner e roster de Worker permanecem conceitos independentes.

### Testes de integração

- Partner persistido: `PartnerDirectory.exists` retorna `true`;
- identidade ausente confirmada: retorna `false`;
- falha de consulta e timeout propagam erro técnico e permanecem distintos da
  ausência de negócio;
- provisionamento válido persiste uma única identidade estável;
- repetição segue a idempotência aprovada e preserva uma única linha de Partner;
- colisão concorrente é protegida pela chave de banco;
- falha durante o provisionamento preserva rollback integral;
- adapter usa o schema `partner` e a transação CLS;
- migration aplica em banco de teste limpo conforme o procedimento do projeto.

### Critérios de aceite

- decisão de onboarding e cardinalidade com Auth registrada no ADR-009;
- tabela Partner criada por migration e representada no schema Prisma;
- `PartnerDirectory` ligado a adapter Prisma local com teste de contrato;
- o fluxo de onboarding provisiona uma identidade de Partner utilizável em
  produção;
- ausência confirmada e indisponibilidade possuem resultados distintos;
- IDs usados nos testes são dinâmicos e representam registros persistidos;
- `prisma validate`, migration test, lint, typecheck e testes do serviço passam;
- o Passo 3 pode demonstrar R-115 consultando essa capacidade real.

## Passo 3 — Persistir e expor criação de ESTABLISHMENT + Bar

### Objetivo

Entregar o primeiro write/read round-trip: criar uma Operation `ESTABLISHMENT` para Partner existente com primeiro Bar na mesma transação, e adicionar Bars separadamente.

### Conceitos de domínio afetados

Operation, Partner ownership, nome único por Partner, Bar próprio, cardinalidade `ESTABLISHMENT 1..N`.

### Regras R-XXX implementadas

- R-010: `CreateBar` exige Operation e não cria Operation;
- R-011/R-021: nenhum Store/Shop agregado; o resultado contém Operation e Bar distintos;
- R-071: o commit de criação do ESTABLISHMENT já contém exatamente um primeiro Bar;
- R-110: unique `(partnerId, name)` e mesmo nome permitido para Partners diferentes;
- R-115: `PartnerDirectory` precisa confirmar existência antes de criar;
- R-020/R-072: schema aceita enum futuro, mas command não aceita `EVENT`;
- R-024/R-100: IDs são dados/UUIDs, nunca branches hardcoded.

### Dependências

- Passos 1–2;
- Passo P-01 concluído em produção;
- decisão de comparação exata de nome;
- CLS transacional configurado.

### Arquivos/módulos provavelmente envolvidos

- `repos/partner/prisma/schema.prisma` e migration `add_operation_and_bar`;
- `src/infrastructure/repositories/operation.mapper.ts`, `operation-prisma.repository.ts`;
- `bar.mapper.ts`, `bar-prisma.repository.ts`;
- wiring em `infrastructure.module.ts`;
- `src/application/operation/commands/create-establishment.handler.ts`;
- `src/application/bar/commands/create-bar.handler.ts`;
- factories/DTOs e módulos `operation.module.ts`, `bar.module.ts`;
- testes de handler e repositório.

### Mudanças de persistência

- `Operation(id, partnerId, name, kind, sellerId nullable, createdAt, updatedAt)`;
- unique `(partnerId, name)` e index por `partnerId`;
- `Bar(id, ownerOperationId, chargeActivationStatus, createdAt, updatedAt)`;
- FK/index `Bar.ownerOperationId -> Operation.id` sem transformar Bar em entidade interna;
- enums Prisma espelhando domínio;
- nenhuma coluna/tabela de Ticketing, abertura, catálogo ou Seller no Bar.

### Casos de uso de aplicação

- `CreateEstablishmentCommand(partnerId interno, name)` gera `operationId` e `initialBarId`, valida Partner/unicidade e salva os dois roots na mesma `@Transactional()`;
- `CreateBarCommand(ownerOperationId)` carrega Operation existente, exige kind `ESTABLISHMENT` nesta fatia e salva somente Bar;
- resultados não inventam `correlationId`, pois não há evento cadastral.

### Portas/adapters

- `OperationRepository.existsByPartnerAndName`, `save`, `findById`;
- `BarRepository.save`, `findById`, `listByOwnerOperationId`;
- adapter local de P-01 para `PartnerDirectory`;
- Prisma adapters via `TransactionHost`, nunca `$transaction` manual.

### Testes de domínio

Já cobertos no Passo 2; adicionar apenas regressões se o mapper revelar perda de invariantes.

### Testes de integração

- Partner inexistente: nenhuma linha Operation/Bar;
- nome duplicado no mesmo Partner: erro de domínio/aplicação e zero segundo Bar;
- corrida de nome: unique de banco impede dois commits;
- mesmo nome em Partner diferente: permitido;
- criação válida: uma Operation `ESTABLISHMENT` e um Bar owner correspondente;
- falha ao salvar Bar: rollback também da Operation;
- `CreateBar` válido adiciona somente Bar; owner inexistente falha;
- input não oferece `kind=EVENT`.

### Critérios de aceite

- todo handler de escrita usa `@Transactional()`;
- atomicidade `Operation + primeiro Bar` demonstrada por teste real de banco;
- após cada criação de ESTABLISHMENT persistida, a consulta retorna ao menos um Bar;
- não há criação implícita de Operation em `CreateBar`;
- `prisma validate`, migration test, lint, typecheck e testes do serviço passam.

## Passo P-02 — Receber a confirmação de relação Partner–Seller

Decisão de entrada: onboarding coordenado, aprovado em 2026-09-09 e detalhado
nos itens 25–29 do ADR-009. Este incremento entrega o receptor interno em partner.

- Regras: R-005/R-008/R-111 (relação persistida `1:N` e consulta por par),
  R-022/R-091 (referências locais a Seller mantido por payment).
- Contrato: `ProvisionPartnerSeller(partnerId, sellerId, confirmationId)`;
  o coordenador guarda a confirmação de payment para aquele par e envia sua
  referência opaca. O handler exige Partner persistido e IDs válidos.
- Persistência: `PartnerSeller(partnerId, sellerId, confirmationId, createdAt)`,
  chave composta pelo par e FK para Partner; repetição preserva a primeira linha.
- Portas: `PartnerSellerRepository.saveConfirmed` e
  `PartnerSellerDirectory.contains`, com adapters Prisma usando a transação CLS.
- Testes: vários Sellers por Partner, consulta isolada por par, repetição e
  concorrência, Partner ausente, rollback, indisponibilidade e timeout.
- Arquivos: schema/migration, porta de escrita, adapters, handler, módulos,
  specs e registro de progresso.
- Aceite local: migration, testes de banco e gates do serviço comprovam a
  recepção idempotente e a consulta da relação confirmada.
- Integração de produção: o contrato do produtor está no Passo P-02 produtor.
  Transporte interno autenticado acompanha o Passo 8.

## Passo P-02 produtor — Confirmar o cadastro do Seller e acionar o receptor

Decisão de entrada: aprovada em 2026-10-12 e detalhada nos itens 30–34 do
ADR-009. Este incremento especifica o produtor e não o implementa.

- Regras: R-008/R-022/R-091 (Seller e dados fiscais permanecem em payment;
  partner guarda a relação confirmada) e R-005/R-111 (o par continua `1:N`).
- Coordenador: o backoffice administrativo, o mesmo que aprova o Partner e
  externo a este monorepo. Ele pede o cadastro ao payment, persiste o
  `confirmationId` da resposta bem-sucedida e só então chama
  `ProvisionPartnerSeller(partnerId, sellerId, confirmationId)`.
- Payment: caso de uso síncrono que cria um Seller ou reconhece um cadastro
  existente e devolve `sellerId`. O payload fiscal e bancário fica no schema
  `payment`. Payment não grava a relação Partner–Seller.
- Partner: reutiliza o receptor já entregue. Não cria Seller e não recebe
  dados fiscais.
- Gateway: transporte fino. A exposição pública permanece no Passo 8.
- Fora deste incremento: aptidão para cobrança (P-03/Passo 5), seleção de
  Seller na Operation (Passo 4) e o formato dos campos IOPay. Esse formato é
  detalhado no início da implementação da fundação em payment.
- Respostas: sucesso devolve `sellerId` e autoriza a chamada ao receptor;
  negação de cadastro não devolve `sellerId` e não chama partner; falha
  transitória é repetida pelo backoffice; repetir a mesma confirmação devolve
  o mesmo `sellerId`.
- Aceite futuro: a fundação em payment cobre criação, reconhecimento do mesmo
  recebedor, negação e falha transitória sem `sellerId`. O receptor de partner
  permanece na evidência já registrada. Nenhum adapter de produção substitui
  a confirmação de payment por retorno constante.

## Passo 4 — Selecionar o Seller da Operation

### Objetivo

Permitir que uma Operation selecione um Seller já relacionado ao Partner, sem copiar Seller para Bar e sem implementar cadastro financeiro.

### Conceitos de domínio afetados

Operation, Partner–Seller relationship, `sellerId`, `OperationSellerSelected`.

### Regras R-XXX implementadas

- R-005/R-008/R-111: a relação suporta vários Sellers; seleção ocorre na Operation e somente dentre Sellers do Partner;
- R-022/R-091: Partner/Operation guardam referência; payment continua dono do Seller;
- R-113: seleção prepara, mas não ativa Bars automaticamente;
- R-050/R-093: seleção não altera catálogo/inventory.

### Dependências

- Passos 1–3;
- receptor de P-02 e Passo P-02 produtor;
- generic event store/outbox do Passo 1.

### Arquivos/módulos provavelmente envolvidos

- método/event emission já criado em `operation.aggregate.ts` no Passo 2;
- evento/payload/routing key de `operation.seller-selected` já criados no Passo 2;
- `application/operation/commands/select-operation-seller.handler.ts`;
- adapter de `PartnerSellerDirectory` fornecido pela fundação;
- update no repository/mapper/module.

### Mudanças de persistência

- usar `Operation.sellerId` já nullable;
- registrar no mesmo commit a atualização de Operation, `PartnerDomainEvent` e `MessageOutbox`;
- nenhuma coluna `sellerId` em Bar.

### Casos de uso de aplicação

- `SelectOperationSeller(operationId, sellerId)`;
- erro not-found para Operation;
- recusa Seller sem relação com o Partner;
- mesma seleção retorna sucesso idempotente sem novo evento;
- Seller diferente é recusado nesta fatia.

### Portas/adapters

- `OperationRepository.findById/update`;
- `PartnerSellerDirectory.contains`;
- `DomainEventPublisher` do kernel com producer `partner-service`;
- adapter de relação não conhece detalhes IOPay.

### Testes de domínio

- primeira seleção altera Operation e emite exatamente um evento;
- repetição igual não muda estado/não emite;
- substituição diferente falha;
- payload contém apenas `operationId`, `partnerId`, `sellerId`, `selectedAt` serializável.

### Testes de integração

- Seller de outro Partner recusado sem update/outbox;
- seleção válida persiste `sellerId`, event store e outbox atomicamente;
- falha do outbox causa rollback do `sellerId`;
- envelope usa routing key/event type iguais, version 1, eventId reutilizado e producer correto.

### Critérios de aceite

- Bar continua sem Seller próprio;
- nenhum cadastro/chamada IOPay é executado;
- selecionar Seller não ativa nenhum Bar;
- a timeline/outbox contém somente o fato aceito;
- testes provam atomicidade e idempotência da repetição.

## Passo 5 — Ativar Bar para cobrança com resolução do Seller do dono

### Objetivo

Ativar um Bar somente após carregar sua Operation dona e resolver em payment o Seller selecionado dessa Operation.

### Conceitos de domínio afetados

Bar, Operation dona, ChargeActivationStatus, Seller resolvível, `BarActivatedForCharging`.

### Regras R-XXX implementadas

- R-059/R-113: sem Seller resolvível não há ativação;
- R-111: Seller vem exclusivamente da Operation dona;
- R-091: resolução financeira fica em payment;
- R-116 (compatibilidade): mesmo em futuro anexo, ownerOperationId continua sendo a fonte;
- R-023/R-070: ativação não é aberto/fechado e não consulta Ticket.

### Dependências

- Passos 3–4;
- P-02 e P-03 com contrato/timeout/erros definidos;
- payment test fixture com Seller resolvível e não resolvível.

### Arquivos/módulos provavelmente envolvidos

- evento/payload/routing key de `bar.activated-for-charging` já criados no Passo 2;
- `application/bar/commands/activate-bar-for-charging.handler.ts`;
- `domain/repositories/seller-resolution.gateway.ts`;
- `infrastructure/clients/payment-seller-resolution.grpc-client.ts`;
- proto/handler de resolução em payment, somente se já houver a fundação de Seller;
- mapper/repository/module updates.

### Mudanças de persistência

- update de `Bar.chargeActivationStatus`;
- event store/outbox no mesmo commit;
- nenhuma cópia de dados Seller no Bar;
- nenhuma tabela de cobrança.

### Casos de uso de aplicação

- `ActivateBarForCharging(barId)`;
- carrega Bar, depois Operation por `ownerOperationId`;
- exige `sellerId` selecionado;
- confirma que a relação Partner–Seller continua válida;
- chama `SellerResolutionGateway`;
- aplica a transição e publica o fato;
- repetição em Bar ativo é idempotente e não publica de novo.

### Portas/adapters

- `BarRepository.findById/update`;
- `OperationRepository.findById`;
- `PartnerSellerDirectory.contains` para elegibilidade atual;
- `SellerResolutionGateway.resolve` via gRPC payment;
- `DomainEventPublisher`.

O gateway deve distinguir: `NOT_FOUND/NOT_RESOLVABLE` (negação de negócio) de `UNAVAILABLE/DEADLINE_EXCEEDED` (falha transitória). Falha transitória nunca é convertida em “Seller inválido”.

### Testes de domínio

- Bar inativo + resolução positiva -> ativo e um evento;
- resolução negativa -> erro e estado inalterado;
- ativação repetida -> no-op sem evento;
- evento referencia Bar e ownerOperation, não um EVENT anexador.

### Testes de integração

- Operation sem sellerId: payment não é chamado e Bar permanece inativo;
- relação Partner–Seller revogada após seleção: ativação recusada e payment não é usado como substituto da relação;
- Seller não resolvível: rollback e zero event/outbox;
- timeout payment: erro transitório e zero commit;
- Seller resolvível: estado + event store + outbox atômicos;
- nenhum campo/consulta Ticketing participa;
- teste de contrato gRPC payment cobre mapping de status.

### Critérios de aceite

- só Bars com Seller resolvível ficam `ACTIVATED_FOR_CHARGING`;
- Seller retornado é o da Operation dona e não fica persistido no Bar;
- evento `bar.activated-for-charging` versão 1 é publicado uma única vez;
- não existe desativação/abertura/fechamento inventada.

## Passo 6 — Persistir e gerir o roster da Operation

### Objetivo

Adicionar Workers ao roster de uma Operation, alterar role e ativar/desativar acesso operacional sem absorver identidade/credenciais de auth.

### Conceitos de domínio afetados

Worker, roster, WorkerRole, WorkerAccessStatus, AuthSubjectId, Operation.

### Regras R-XXX implementadas

- R-080/R-082/R-117: um vínculo Worker pertence a exatamente uma Operation e não a Bar;
- R-081/R-085: conjunto fechado e semântica das cinco roles;
- R-057/R-058: `CASHIER` disponível no v1, sem executar venda;
- R-083: Promoter não é aceito como role;
- R-084: Partner não é adicionado automaticamente;
- R-090: auth possui identidade/credencial/JWT; partner guarda somente vínculo opaco e estado/role;
- R-092: nenhum estado de Ficha/venda/montagem é persistido aqui.

### Dependências

- Passos 2–3;
- P-04;
- decisão de status mínimo `INACTIVE/ACTIVE`.

### Arquivos/módulos provavelmente envolvidos

- alterações em `operation.aggregate.ts` e `worker.entity.ts`;
- eventos/payloads de acesso de Worker já criados no Passo 2;
- migration `add_operation_worker_roster`;
- repository/mapper de Operation com persistência do roster;
- handlers `add-worker-to-roster`, `change-worker-role`, `activate-worker`, `deactivate-worker`;
- adapter `auth-worker-identity.grpc-client.ts` ou adapter definido por P-04;
- DTOs/modules/specs.

### Mudanças de persistência

- `OperationWorker(id, operationId, authSubjectId, role, accessStatus, createdAt, updatedAt)`;
- FK/index por `operationId`;
- sem `barId`, senha, access code, JWT, expirationDate, ticketingId ou promoterId;
- sem unique global em `authSubjectId` nesta fatia;
- worker activation/deactivation grava event store/outbox junto do aggregate Operation.

### Casos de uso de aplicação

- `AddWorkerToRoster(operationId, authSubjectId, role)` cria `INACTIVE`;
- `ChangeWorkerRole(operationId, workerId, role)`;
- `ActivateWorkerOperationalAccess(operationId, workerId)`;
- `DeactivateWorkerOperationalAccess(operationId, workerId)`;
- não implementar remove/expire/reactivate como conceitos separados.

### Portas/adapters

- `OperationRepository` salva/rehidrata roster;
- `WorkerIdentityGateway.exists(authSubjectId)`;
- `DomainEventPublisher` para ativação/desativação;
- auth adapter não escreve credenciais.

### Testes de domínio

- todas as cinco roles aceitas e qualquer outra rejeitada;
- Worker nasce inativo;
- ativar/desativar transiciona e emite um único fato; repetição é idempotente;
- role change altera autorização, não identidade/status;
- Worker de Operation A não pode ser mutado via Operation B;
- nenhuma inclusão implícita do Partner;
- nenhum conceito Promoter/expiração.

### Testes de integração

- authSubject ausente é recusado sem persistência;
- falha transitória do auth não cria Worker;
- roster persiste/reidrata todas as roles/status;
- activation/deactivation é atômica com event store/outbox;
- constraint/FK impede Worker órfão;
- payloads não carregam email, senha, token ou dados de Ticketing.

### Critérios de aceite

- roster é consultável somente por Operation;
- nenhuma API por Bar para gerir Worker existe;
- CASHIER pode ser cadastrado/ativado;
- Partner autenticado não aparece no roster sem `AddWorkerToRoster` explícito;
- eventos de acesso versão 1 são publicados somente em transições reais.

## Passo 7 — Consultas e autorização operacional reutilizável

### Objetivo

Fornecer leituras de Operation/Bar/roster e uma decisão síncrona de autorização que os fluxos externos possam consumir sem mover Ficha, catálogo ou cobrança para partner.

### Conceitos de domínio afetados

Operation dona, Bars próprios, Worker ativo, role, OperationalAction, charging context.

### Regras R-XXX implementadas

- R-010/R-021/R-071: leitura preserva Operation separada e Bars próprios `1..N`;
- R-050/R-093: respostas expõem `barId`, não oferta;
- R-080/R-081/R-085/R-117: autorização exige Operation correta, Worker ativo e role compatível;
- R-111/R-113: contexto de cobrança resolve Seller a partir do dono e exige Bar ativo;
- R-023/R-070/R-090/R-092: resposta não contém gate aberto/fechado, Ticket, credencial, Ficha ou estado de Order.

### Dependências

- Passos 3–6;
- matriz role → action validada no Passo 2.

### Arquivos/módulos provavelmente envolvidos

- queries `get-operation`, `list-operations-by-partner`, `list-bars-by-operation`, `get-roster`;
- query `authorize-operational-action`;
- query `resolve-bar-operational-context`;
- DTOs de aplicação e mappers de resposta;
- query handlers/repositories, sem read-model novo.

### Mudanças de persistência

Nenhuma tabela nova. Confirmar índices por `partnerId`, `ownerOperationId` e `operationId` do Worker.

### Casos de uso de aplicação

- `GetOperation(operationId)`;
- `ListOperationsByPartner(partnerId)`;
- `ListBarsByOperation(operationId)`;
- `GetOperationRoster(operationId)`;
- `AuthorizeOperationalAction(workerId, operationId, action)`;
- `ResolveBarOperationalContext(barId)` retorna owner operation, activation status e sellerId resolvido/referenciado, sem cobrar.

### Portas/adapters

- repositories existentes;
- `SellerResolutionGateway` somente quando o contrato pedir resolução atual, nunca para leituras cadastrais simples;
- **ARCHITECTURAL DECISION:** usar QueryBus/application queries compartilhadas por gRPC e GraphQL dev, em vez de duplicar lógica no resolver/controller.

### Testes de domínio

- tabela parametrizada role/action;
- Worker inativo sempre negado;
- Worker de outra Operation sempre negado, mesmo com role correta;
- `MANAGER` não ganha automaticamente ações de READER/CASHIER salvo se a matriz explicitamente disser; uma role é autorização fechada, não hierarquia implícita.

### Testes de integração

- listagem por Partner não vaza Operations de outro Partner;
- Bars listados são somente os próprios pelo ownerOperationId;
- roster não é filtrado/duplicado por Bar;
- contexto de Bar retorna Seller do dono e nenhuma oferta/Order/Ticket;
- CASHIER ativo autorizado a `START_IN_PERSON_CONSUMPTION_SALE`, mas nenhuma venda é criada;
- READER/MOUNTER/DOORMAN/MANAGER só recebem a decisão correspondente.

### Critérios de aceite

- consumidores externos conseguem tomar decisão de escopo sem acesso direto ao banco;
- respostas são somente dados de partner e referências opacas;
- nenhuma query executa efeito financeiro, de inventory, order ou Ticketing;
- matriz de autorização tem cobertura completa e negativa.

## Passo 8 — Expor gRPC no `partner` e GraphQL no BFF

### Objetivo

Completar a fatia de transporte: `api-gateway` fino expõe GraphQL e delega via gRPC, sem regras, banco, broker ou CQRS de domínio no BFF.

### Conceitos de domínio afetados

Todos os casos de uso anteriores apenas na fronteira de serialização. Nenhuma nova regra de domínio.

### Regras R-XXX implementadas

- R-084/R-090: gestão usa a identidade Partner derivada pelo BFF e não cria Worker/credencial implicitamente;
- R-010/R-071/R-110/R-113/R-117: contratos tornam os casos de uso acessíveis sem enfraquecer suas invariantes;
- R-070: proto/schema não contêm `requiresValidTicket`;
- R-091/R-092/R-093: gateway não incorpora Seller financeiro, Ficha/Order ou catálogo.

### Dependências

- Passos 3–7;
- P-05;
- contrato gRPC versionado em `@tap/contracts`.

### Arquivos/módulos provavelmente envolvidos

- `repos/contracts/proto/partner/v1/partner.proto`;
- `repos/contracts/scripts/generate.mjs`, exports/package paths e generated via comando;
- `repos/partner/src/infrastructure/entrypoint/partner.grpc-controller.ts`, mapper, filter e module;
- `repos/partner/src/@core/main.ts` para gRPC;
- `repos/api-gateway/src/infrastructure/clients/partner.client.ts`, mapper e module wiring;
- `repos/api-gateway/src/application/partner/dto/**`;
- `repos/api-gateway/src/infrastructure/entrypoint/partner.resolver.ts` e module;
- `.env.example` com `PARTNER_GRPC_URL`;
- schemas GraphQL gerados, nunca editados manualmente.

### Mudanças de persistência

Nenhuma.

### Casos de uso de aplicação

RPCs/mutations/queries correspondentes aos Passos 3–7. Mutations de gestão não recebem `partnerId` público quando ele puder ser derivado da sessão. `CreateBar`, Seller e roster validam ownership no serviço, não no mapper.

### Portas/adapters

- partner gRPC controller -> CommandBus/QueryBus;
- api-gateway client -> client gRPC gerado;
- GraphQL resolver -> partner client;
- nenhum repository, Prisma, RabbitMQ ou regra no gateway.

### Testes de domínio

Nenhum novo.

### Testes de integração

- contract generation/verify sem edição manual de `generated/**`;
- mapping de todos os enums e erros gRPC;
- GraphQL -> BFF -> gRPC -> handler para criação, Seller, ativação, roster e queries;
- usuário não pode escolher `partnerId` de terceiro no input;
- partner/operation/bar not found e invariantes viram códigos/erros previsíveis;
- introspecção confirma ausência de mutation/query Ticketing e de campos proibidos.

### Critérios de aceite

- BFF continua sem DB/broker/domínio;
- `PARTNER_GRPC_URL` tem default `localhost:50055` documentado;
- contratos gerados passam `contracts:verify`;
- GraphQL code-first atualizado pelo build;
- fluxo de gestão completo funciona através da fronteira pública autenticada.

## Passo 9 — E2E, documentação, observabilidade e fechamento

### Objetivo

Provar o slice ponta a ponta, seus negativos e suas fronteiras, atualizar a documentação autoritativa e executar todos os gates do monorepo.

### Conceitos de domínio afetados

Todos os conceitos do slice; nenhum novo conceito.

### Regras R-XXX implementadas

Validação agregada de R-005, R-008, R-010, R-011, R-021, R-022, R-023, R-050, R-051, R-053, R-054, R-055, R-056, R-057, R-058, R-059, R-070, R-071, R-080, R-081, R-082, R-084, R-085, R-090, R-091, R-092, R-093, R-100, R-110, R-111, R-113, R-115 e R-117. R-012/R-020/R-072/R-073/R-083/R-112/R-114/R-116 permanecem somente como compatibilidade/ausência, sem implementação de Ticketing.

### Dependências

- Passos 0–8;
- fixtures reais/de teste para P-01 a P-05;
- Postgres, RabbitMQ, auth, payment, partner e api-gateway disponíveis no ambiente E2E.

### Arquivos/módulos provavelmente envolvidos

- testes E2E/contract do serviço e gateway;
- `docs/servicos-e-eventos.md` (serviço, plano sync e quatro eventos);
- `AGENTS.md`, `.cursor/rules/events-overview.mdc`, `.env.example`;
- runbooks/README do partner se necessário;
- CI/root scripts já iniciados no Passo 1.

### Mudanças de persistência

Nenhuma nova por padrão. Apenas correções comprovadas pelos testes, sempre com migration nova; nunca reset destrutivo.

### Casos de uso de aplicação

Cenário canônico E2E:

1. usar Partner existente e Partner–Seller válido;
2. criar ESTABLISHMENT e receber `operationId + initialBarId`;
3. adicionar segundo Bar;
4. selecionar Seller;
5. ativar somente o primeiro Bar;
6. adicionar/ativar CASHIER;
7. autorizar `START_IN_PERSON_CONSUMPTION_SALE` no owner Operation;
8. desativar o CASHIER e confirmar que a mesma autorização passa a ser negada;
9. consultar Operation, dois Bars e roster;
10. confirmar que nenhuma Ficha/Order/cobrança/oferta/Ticket foi criada;
11. confirmar os quatro tipos de evento apenas quando suas transições ocorrerem.

### Portas/adapters

Todos os adapters reais. Falhas externas devem preservar a classificação de negócio vs transitória e nunca deixar commit parcial.

### Testes de domínio

Rodar toda a suíte pura; cobertura obrigatória da matriz de roles, invariantes de owner, Seller e estados.

### Testes de integração

Além do happy path:

- Partner inexistente;
- nome duplicado mesmo Partner e nome igual em Partner diferente;
- tentativa de criar EVENT;
- CreateBar com Operation inexistente;
- Seller não relacionado, ausente e payment indisponível;
- ativação antes da seleção;
- Worker inexistente/inativo/de outra Operation/role errada;
- repetição idempotente de Seller, ativação e status de Worker;
- rollback quando event store/outbox falha;
- eventId estável event store -> outbox -> broker;
- schema/proto/GraphQL sem Ticketing, catálogo, credenciais, Ficha e Order;
- busca automatizada por `requiresValidTicket`, `party_shop`, `Store`, `Shop` como classes/models e hardcodes proibidos.

### Critérios de aceite

- cenário canônico passa pela API pública;
- cada negativo falha antes de efeito persistente indevido;
- eventos publicados são somente os quatro aprovados, via outbox;
- documentação mostra partner como domínio, não participante da saga;
- `bun run prisma:generate`, `lint`, `typecheck`, `prisma:validate`, `format:check`, `build` e `test` passam na raiz;
- migrations sobem em banco limpo sem reset;
- nenhuma alteração de Ticketing foi feita.

## 6. Matriz resumida de cobertura

| Área | Passo que implementa | Evidência principal |
| --- | --- | --- |
| Fundação persistida de Partner | P-01 | tabela Partner + onboarding + contrato do directory |
| Partner obrigatório | P-01, 3 | directory real + teste de rollback integral |
| Nome único por Partner | 3 | policy/repository + unique DB |
| ESTABLISHMENT com primeiro Bar | 3 | transação atômica + rollback test |
| Bar adicional não cria Operation | 3 | handler/repository test |
| EVENT preservado, não criado | 2–3, 8–9 | enum reservado + ausência de input/API |
| Seller selecionado na Operation | 4 | state + relation port + evento |
| Seller do dono ativa Bar | 5 | owner lookup + payment resolver + evento |
| Roster único por Operation | 6 | Worker FK/aggregate + testes cross-operation |
| Roles/autorização | 2, 6–7 | matriz parametrizada + query |
| Auth/Payment/Order/Inventory externos | 0, 4–8 | portas e ausência de modelos copiados |
| Sem Ticketing | todos | ausência estrutural + contract scan |
| Outbox/eventId | 4–6, 9 | testes de atomicidade/envelope |
| BFF puro | 8 | GraphQL -> gRPC, sem DB/broker |

## 7. Regras de execução para cada coding agent

- Ler este passo e sua cápsula R-XXX antes de editar; não precisa abrir o catálogo completo para descobrir comportamento.
- Ler integralmente o docset canônico antes de código backend.
- Não atravessar um gate P-XX com fake de produção ou hardcode.
- Alterações de domínio vêm primeiro e são verificadas por teste puro; adapters não decidem invariantes.
- Escritas usam `@Transactional()`; repository, event store e outbox compartilham a mesma transação.
- Eventos só saem por `DomainEventPublisher`; RabbitMQ direto é proibido.
- Não copiar kernel nem editar `generated/**`/`schema.gql` manualmente.
- Não adicionar biblioteca sem justificativa documental.
- Se surgir requisito de troca de Seller, desativação de Bar, expiração/remoção de Worker, atributos descritivos do Bar ou normalização do nome, parar: são requisitos ausentes, não detalhes livres de implementação.
- Se surgir qualquer entidade/campo/use case de Ticketing, mover para o próximo slice; não ampliar este plano.
