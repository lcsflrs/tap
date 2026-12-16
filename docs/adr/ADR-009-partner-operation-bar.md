# ADR-009 — Serviço `partner` para Operation + Bar

**Status:** Aceito — execução condicionada aos gates P-01 a P-05

## Contexto

A primeira fatia de Operation + Bar entrega Operations `ESTABLISHMENT`, seus
Bars e o roster operacional. O modelo aprovado mantém Partner como proprietário
de negócio, Seller em payment, identidade em auth, Ficha/Order em order e oferta
em inventory. `EVENT` e Ticketing ficam reservados para uma fatia futura.

O monorepo ainda não possui o serviço `partner` nem as fundações de Partner,
relação Partner–Seller, resolução de Seller, identidade de Worker e claim do
ator Partner. Esses contratos são gates de entrada, não pontos de extensão para
fixtures ou configuração estática em produção.

Restrições de domínio preservadas por esta decisão: R-010, R-021, R-071, R-090,
R-091, R-092, R-093, R-110, R-113, R-115 e R-117.

## Decisão

### Fronteira e estilo do serviço

1. Criar `repos/partner` como bounded-context service dono dos slices de Partner,
   Operation, Bar e roster. O `api-gateway`, `order`, `auth`, `payment` e
   `inventory` continuam com suas responsabilidades atuais.
2. Adotar estilo híbrido: commands e queries entram sincronamente por gRPC;
   fatos de negócio selecionados saem por Transactional Outbox. `partner` não
   participa da saga de Order.
3. Reservar HTTP/GraphQL de health/dev em `4007`, gRPC em `50055`, schema
   PostgreSQL `partner` e producer de envelope `partner-service`.
4. Usar um stream genérico `PartnerDomainEvent`, sem FK para um aggregate
   específico, identificado por `(aggregateType, aggregateId)` e com versão
   única por `(aggregateType, aggregateId, aggregateVersion)`.
5. Manter a primeira fatia sem entrada assíncrona. Ela não cria consumer nem
   `ProcessedInboundEvent`; se um consumer for acrescentado, dedupe por
   `eventId` na mesma transação passa a ser requisito.

### Consistência e modelo relacional

6. `CreateEstablishment` coordena `Operation.createEstablishment` e `Bar.create`
   na mesma transação, retornando os dois IDs. Operation e Bar continuam
   aggregates distintos; `CreateBar` recebe uma Operation existente.
7. Persistir o nome recebido, exigir valor presente e não vazio e aplicar
   igualdade exata no unique `(partnerId, name)`. Normalização, case-folding,
   slug e limite lexical dependem de requisito posterior.
8. Reservar `EVENT` nos enums de domínio, Prisma e contrato. A API pública desta
   fatia oferece somente criação de `ESTABLISHMENT`.
9. Persistir `Operation`, `Bar` e `OperationWorker` em tabelas separadas. FKs
   preservam ownership e roster sem ampliar fronteiras de aggregate.
10. Armazenar no Bar somente os estados
    `NOT_ACTIVATED_FOR_CHARGING` e `ACTIVATED_FOR_CHARGING`.
11. Armazenar no Worker somente `INACTIVE` e `ACTIVE`; a entrada no roster ocorre
    como `INACTIVE`.
12. Tratar `authSubjectId` como identificador opaco, sem constraint global de
    unicidade nesta fatia.

### Seller, eventos e idempotência

13. A Operation aceita a primeira seleção de Seller. Repetir o mesmo `sellerId`
    é sucesso idempotente; selecionar outro Seller aguarda requisitos de troca.
14. Publicar somente estes fatos, todos versão 1:

    - `operation.seller-selected`;
    - `bar.activated-for-charging`;
    - `operation.worker-access-activated`;
    - `operation.worker-access-deactivated`.

15. Alterações cadastrais de criação de Operation/Bar não emitem evento. Seus
    retornos síncronos também não fabricam `correlationId`.
16. Repetições de seleção de Seller, ativação de Bar e ativação/desativação de
    Worker em estado já efetivo são no-op bem-sucedidos e não emitem evento.
17. Expor autorização operacional como query que retorna decisão e contexto.
    A query não executa Ficha, venda, entrega, cobrança ou check-in.
18. O BFF obtém `partnerId` de sessão/claim validada. Mutations públicas de
    gestão não recebem um `partnerId` livre do cliente; contratos internos
    transportam o ID apenas junto de identidade de serviço autenticada.

### Fundação de onboarding do Partner

19. Um Partner nasce após aprovação manual pelo backoffice. O sistema de
    backoffice é a fonte persistente da aprovação e de seu `approvalId` UUID;
    mantém também a auditoria do ator e do instante da aprovação.
20. O backend administrativo usa o `api-gateway` como transporte fino para o
    comando síncrono de provisionamento no `partner`. O gateway valida a sessão
    administrativa e encaminha `approvalId` e `authSubjectId`, sem possuir a
    regra ou a persistência do onboarding. A exposição desse transporte
    permanece no Passo 8; P-01 entrega o caso de uso interno.
21. Auth fornece `authSubjectId` canônico, estável e opaco. Login Google, OTP e
    outros provedores são normalizados por Auth para esse subject; email, CPF,
    credenciais, provider IDs e JWT não são persistidos no Partner.
22. A cardinalidade desta fatia é `AuthSubject 1:N Partner`, com cada Partner
    ligado a exatamente um AuthSubject proprietário. Vários estabelecimentos
    do mesmo contratante continuam representados por um Partner com várias
    Operations.
23. `onboardingApprovalId` é a chave permanente de idempotência do
    provisionamento e possui unicidade no banco. Repetir a mesma chave com o
    mesmo subject retorna o `partnerId` existente; reutilizá-la com outro
    subject é conflito. A escrita atômica resolve chamadas concorrentes.
24. No futuro P-05, o usuário seleciona um Partner ativo e Auth valida a relação
    antes de emitir um access token curto com somente esse `partner_id`. Trocar
    de Partner emite outro token; o BFF deriva o contexto da claim validada.

### Onboarding coordenado da relação Partner–Seller (P-02)

Decisão aprovada pelo usuário em 2026-09-09: opção 1, onboarding coordenado.

25. O coordenador de onboarding obtém de payment a confirmação de que o Seller
    foi cadastrado ou teve um cadastro existente reconhecido para aquele
    Partner, nos termos dos itens 30–34. Mantém a evidência persistente dessa
    resposta sob um `confirmationId` opaco e estável e solicita o
    provisionamento interno em partner após essa confirmação.
26. `ProvisionPartnerSeller(partnerId, sellerId, confirmationId)` recebe a
    confirmação desse coordenador confiável. Partner verifica sua identidade
    de negócio persistida e registra o par e a referência da confirmação.
    A autenticação do chamador integra o transporte do Passo 8, seguindo P-01.
27. O par `(partnerId, sellerId)` é a chave de idempotência. Repetições,
    inclusive concorrentes, preservam a primeira confirmação e seu timestamp.
    Cada Partner comporta vários pares. A confirmação identifica evidência,
    enquanto a identidade da relação é o par; cardinalidades adicionais de
    Seller entre Partners aguardam requisitos próprios.
28. `PartnerSellerDirectory.contains` consulta somente pares confirmados
    persistidos. O registro contém IDs e timestamp; dados fiscais e a aptidão
    financeira corrente são responsabilidade de payment (P-03). A recepção
    interna é uma escrita cadastral síncrona, com resultado composto pelos IDs
    da relação. Os fatos de seleção da Operation pertencem ao Passo 4.
29. P-02 entrega o lado receptor em partner. Os itens 30–34 nomeiam o
    coordenador e o critério de confirmação de payment. A fundação de Seller
    em payment e a execução dessa sequência pelo backoffice ainda precisam ser
    implementadas antes de declarar o onboarding completo em produção. Testes
    locais comprovam a persistência e a consulta; testes com doubles
    representam essa fronteira, e sua evidência deve ser identificada
    separadamente de uma integração real.

### Produtor da confirmação Partner–Seller

Decisão aprovada pelo usuário em 2026-10-12. Completa os itens 25–29 e não
implementa o produtor.

30. O coordenador é o mesmo backoffice administrativo que aprova o Partner
    (itens 19–20). Ele é a fonte persistente da evidência. Pede ao payment o
    cadastro ou o reconhecimento do Seller, guarda a resposta bem-sucedida sob
    o `confirmationId` e só então solicita `ProvisionPartnerSeller`.
31. Partner não cria Seller. Payment não persiste a relação Partner–Seller. O
    `api-gateway` permanece transporte fino, como no item 20. A exposição
    pública desse transporte continua no Passo 8.
32. A operação de payment neste passo confirma cadastro: cria um Seller ou
    reconhece um cadastro existente e devolve `sellerId`. Dados fiscais e
    bancários permanecem em payment. O critério de sucesso é o `sellerId`
    devolvido. Aptidão para receber cobrança continua em P-03 e só é exigida
    na ativação do Bar.
33. A origem do pedido é o backoffice, que já possui o `partnerId`
    provisionado. Payment é o dono do payload do Seller. O formato dos campos
    fiscais e IOPay entra na fundação de Seller em payment e não é copiado
    para partner.
34. Contrato de resposta e erro dessa operação:
    - sucesso: payment devolve o `sellerId` do cadastro criado ou reconhecido;
      o backoffice persiste o `confirmationId` dessa resposta e chama partner;
    - negação de cadastro: payment não devolve `sellerId`; o backoffice não
      grava confirmação de sucesso e não chama partner;
    - falha transitória: o backoffice repete o fluxo; partner só é chamado
      depois de uma confirmação persistida;
    - repetir a mesma confirmação do mesmo recebedor devolve o mesmo
      `sellerId`. A chave concreta dessa idempotência em payment é escolhida
      na implementação da fundação de Seller, com a restrição de não criar um
      segundo Seller para a confirmação repetida.

## Contratos dos gates

Em todos os gates, `false` representa somente ausência confirmada. Falha de
rede, banco ou deadline propaga uma falha transitória e preserva rollback. As
chamadas externas fazem uma tentativa por command; uma nova tentativa ocorre
por reexecução idempotente do command após o encerramento da transação.

| Gate                               | Owner e contrato                                                                                                                                    | Protocolo e sucesso                                                                                                  | Ausência ou negação de negócio                                                                                             | Falha transitória e timeout                                                                                 | Libera  |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------- |
| **P-01 — Partner foundation**      | Slice Partner em `partner`; `PartnerDirectory.exists(partnerId: Id): Promise<boolean>` sobre Partner persistido.                                    | Adapter local no schema `partner`; `true` somente para Partner existente.                                            | Partner ausente retorna `false`; ID malformado é `INVALID_ARGUMENT` na fronteira.                                          | Erro de conexão/consulta e timeout propagam; budget de statement/transação de 5 s.                          | Passo 3 |
| **P-02 — Partner–Seller relation** | Slice Partner em `partner`; `PartnerSellerDirectory.contains(partnerId: Id, sellerId: Id): Promise<boolean>` sobre relação persistida `1:N`.        | Adapter local no schema `partner`; `true` somente para vínculo elegível confirmado.                                  | Partner, Seller ou vínculo ausente retorna `false`.                                                                        | Erro de conexão/consulta e timeout propagam; budget de statement/transação de 5 s.                          | Passo 4 |
| **P-03 — Seller resolution**       | `payment`; `SellerResolutionGateway.resolve(sellerId: Id): Promise<ResolvedSeller>`, onde o resultado contém somente o `sellerId` opaco confirmado. | gRPC versionado em `tap.payment.v1`; sucesso confirma Seller apto a receber cobrança.                                | `NOT_FOUND` = Seller ausente; `FAILED_PRECONDITION` = Seller existente e não resolvível; `INVALID_ARGUMENT` = ID inválido. | `UNAVAILABLE` e `DEADLINE_EXCEEDED` permanecem transitórios; deadline cliente configurável, default 5 s.    | Passo 5 |
| **P-04 — Worker identity**         | `auth`; `WorkerIdentityGateway.exists(authSubjectId: Id): Promise<boolean>`.                                                                        | gRPC versionado em `tap.auth.v1`; resposta positiva confirma apenas a identidade opaca.                              | `false`/`NOT_FOUND` = subject ausente; `INVALID_ARGUMENT` = ID inválido.                                                   | `UNAVAILABLE` e `DEADLINE_EXCEEDED` permanecem transitórios; deadline cliente configurável, default 5 s.    | Passo 6 |
| **P-05 — Partner actor claim**     | `auth` emite e `api-gateway` valida `partnerId: string` junto do `sub` opaco da sessão.                                                             | JWT/sessão validada no BFF; o BFF encaminha `partnerId` em gRPC interno e aplica deadline configurável, default 5 s. | Claim ausente impede mutations de gestão; claim malformada invalida a sessão.                                              | Indisponibilidade/deadline de `partner` vira `UNAVAILABLE`/`DEADLINE_EXCEEDED`, nunca autorização negativa. | Passo 8 |

P-01 e P-02 pertencem à fundação de onboarding de Partner. P-03 não expõe
dados IOPay. P-04 não transporta email, credencial ou token. P-05 não torna o
Partner um Worker e não confia em `partnerId` enviado no input GraphQL.

## Compatibilidade exigida no kernel

O kernel atual expõe `DomainEventStore.nextVersion(aggregateId)` e busca a
última versão apenas por `aggregateId`. Esse contrato atende streams com um
único tipo de aggregate, mas conflita com o `PartnerDomainEvent` genérico que
reúne Operation e Bar.

Antes de concluir o Passo 1, o contrato e o adapter do kernel devem calcular a
versão por `(aggregateType, aggregateId)`, preservando os serviços existentes,
e `DomainEventDelegateName` deve admitir `partnerDomainEvent`. A alternativa de
confiar apenas na improbabilidade de colisão de UUID adapta a identidade do
aggregate à implementação atual e fica rejeitada.

## Verificação dos contratos

Cada gate precisa de teste de contrato que prove:

- sucesso com a identidade/relação persistida;
- ausência ou inelegibilidade com a classificação de negócio definida acima;
- indisponibilidade separada de ausência;
- deadline separado de ausência;
- nenhum commit parcial diante de falha transitória.

P-03 também prova a distinção `NOT_FOUND`/`FAILED_PRECONDITION`; P-04 prova que
somente o identificador opaco cruza a fronteira; P-05 prova que o schema público
não recebe `partnerId` e que o valor encaminhado vem da sessão validada.

## Alternativas consideradas

| Alternativa                                                             | Razão para rejeição                                                                               |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Colocar Operation/Bar no `api-gateway`                                  | Viola o BFF puro do ADR-006 e moveria domínio/persistência para a fronteira de UI.                |
| Colocar a fatia em order, auth ou payment                               | Mistura ownership operacional com Ficha/Order, identidade ou Seller financeiro.                   |
| Participar da saga de Order                                             | Operation/Bar recebe commands síncronos e publica fatos próprios; não avança a saga de pedido.    |
| Operation manter Bars como entidades internas                           | Impede identidade e referências externas independentes e o futuro anexo por EVENT.                |
| Criar ESTABLISHMENT antes do primeiro Bar em commits separados          | Permitiria estado persistido fora da cardinalidade `1..N`.                                        |
| Adapters de produção baseados em `.env`, IDs fixos ou retorno constante | Atravessariam P-01 a P-05 sem confirmar as relações de negócio.                                   |
| Partner criar o Seller ou guardar dados fiscais                        | O cadastro do recebedor permanece em payment (itens 31–33).                                       |
| Payment persistir a relação Partner–Seller                             | A relação confirmada permanece no receptor de partner (itens 26 e 31).                            |
| Tratar o cadastro do Seller como aptidão para cobrança                 | A aptidão corrente é P-03 e só entra na ativação do Bar (item 32).                                |
| Adicionar `ProcessedInboundEvent` preventivamente                       | A primeira fatia não consome eventos; a tabela acompanha a entrada assíncrona quando ela existir. |

## Consequências

- O serviço ganha isolamento lógico no desenvolvimento e mantém a opção de
  banco físico separado no lançamento, conforme ADR-001.
- Escritas com fatos usam `@Transactional()`, `DomainEventPublisher` e adapters
  do `@tap/kernel`; somente o outbox worker publica no RabbitMQ.
- A fatia depende de quatro capacidades de fundação e de uma claim autenticada.
  Cada passo permanece fechado até seu gate possuir adapter real e teste de
  contrato.
- `partner` introduz um write-model híbrido com dois aggregates no mesmo stream
  genérico; a evolução de versionamento do kernel é requisito do scaffold.
- `EVENT`, Ticketing, troca de Seller, desativação de Bar, expiração/remoção de
  Worker e atributos descritivos do Bar permanecem em decisões futuras.

## Referências

- [`operation-bar.packet.md`](../partner/operation-bar.packet.md)
- [`operation-bar-domain-model.md`](../partner/operation-bar-domain-model.md)
- [`operation-bar-implementation-plan.md`](../partner/operation-bar-implementation-plan.md)
- [ADR-001](./ADR-001-schema-por-servico-em-dev.md)
- [ADR-004](./ADR-004-kernel-compartilhado.md)
- [ADR-005](./ADR-005-at-least-once-dedupe-eventid.md)
- [ADR-006](./ADR-006-api-gateway-bff-puro.md)
- [ADR-007](./ADR-007-auth-identity-sync.md)
- [ADR-008](./ADR-008-payment-wallet-sync.md)
