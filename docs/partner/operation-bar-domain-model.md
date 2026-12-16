# Operation + Bar — modelo conceitual de domínio

> Fonte de negócio exclusiva: [`operation-bar.packet.md`](./operation-bar.packet.md). Este documento modela primeiro `ESTABLISHMENT` e preserva apenas as extensões mínimas necessárias para um futuro `EVENT`.

## 1. Scope

### Incluído

- Decision → R-010, R-021, R-071 → o primeiro alvo é a criação e manutenção de uma `Operation` do kind `ESTABLISHMENT` e de seus `Bars`, preservando que criar um Bar e criar uma Operation são ações distintas.
- Decision → R-110, R-115 → o modelo inclui a identidade da Operation, sua pertença obrigatória a um Partner e a unicidade do nome no escopo desse Partner.
- Decision → R-008, R-111, R-113 → o modelo inclui a referência ao Seller selecionado pela Operation e a condição que essa seleção impõe à ativação de cobrança dos Bars.
- Decision → R-080, R-081, R-082, R-085, R-117 → o modelo inclui o roster único da Operation, o Worker, sua condição ativa e suas roles operacionais.
- Decision → R-020, R-072, R-112, R-116 → o modelo reserva compatibilidade conceitual para `EVENT`, Ticketing opcional e Bars próprios ou anexados, sem implementar esse kind agora.
- Decision → R-050, R-051, R-090, R-091, R-092, R-093 → o modelo descreve os contratos de fronteira necessários com Auth, Payment, Inventory e Order sem absorver os modelos desses contextos.

### Excluído

- Decision → R-020, R-072, R-114 → comportamento interno de `EVENT`, Ticketing, convite, ingresso, check-in e Promoter não é modelado nesta fatia.
- Decision → R-050, R-051, R-093 → SKU, preço, estoque, disponibilidade e catálogo pertencem a Inventory e não são entidades nem value objects deste domínio.
- Decision → R-053, R-054, R-055, R-056, R-057, R-058, R-092 → Ficha, Order, venda presencial, leitura, cobrança, saga, fila de montagem e entrega pertencem a Order/Payment e não são estados de Operation ou Bar.
- Decision → R-090 → credenciais, access code, login, sessão e JWT pertencem a Auth.
- Decision → R-091 → cadastro do Seller e detalhes IOPay pertencem a Payment.
- Decision → R-011, R-022 → `Store` não é recriada como agregado, entidade, value object ou alias de Operation.
- Decision → R-023 → horário de funcionamento e um gate geral de aberto/fechado não integram o modelo v1.
- Decision → R-024, R-100 → IDs, CPFs, access codes ou configurações legadas hardcoded não integram decisões de domínio.

## 2. Ubiquitous Language

| Termo | Definição baseada no packet |
| --- | --- |
| **Partner** | Decision → R-001, R-110, R-111 → pessoa física contratante, correspondente ao `Owner` legado, que possui Operations e mantém relações com Sellers. |
| **Operation** | Decision → R-110, R-115 → unidade operacional que pertence obrigatoriamente a um Partner, possui nome único dentro dele e tem kind `ESTABLISHMENT` ou `EVENT`. |
| **ESTABLISHMENT** | Decision → R-021, R-071 → Operation permanente composta por um ou mais Bars e sem Ticketing. |
| **EVENT** | Decision → R-012, R-020, R-072 → Operation correspondente à `Party` legada, sempre pertencente a um Partner, que futuramente poderá combinar Ticketing opcional com zero ou mais Bars. |
| **Bar** | Decision → R-010, R-021, R-050, R-093 → ponto de consumo correspondente ao `Shop` legado, com identidade estável usada por Inventory e pelos fluxos de consumo. |
| **Operation dona** | Decision → R-111, R-112, R-116, R-117 → única Operation à qual um Bar pertence; determina Seller e roster aplicáveis ao consumo mesmo quando outro EVENT anexa o Bar. |
| **Bar próprio** | Decision → R-112, R-116 → Bar cuja Operation dona é a própria Operation que o oferece. |
| **Bar anexado** | Decision → R-073, R-112, R-116 → Bar existente apenas referenciado por um EVENT, sem transferência de propriedade, cópia de catálogo, troca de Seller ou substituição de roster. |
| **Seller** | Decision → R-008, R-091, R-111 → recebedor externo pertencente a Payment; o Partner mantém a relação e a Operation seleciona a referência usada pelos Bars que possui. |
| **Seller resolvível** | Decision → R-059, R-111, R-113 → Seller selecionado que continua elegível na relação do Partner e pode ser resolvido pelo contrato com Payment para receber a cobrança. |
| **Worker** | Decision → R-080, R-082, R-117 → integrante do roster de exatamente uma Operation; condição ativa e role governam seu acesso operacional, sem escopo próprio por Bar. |
| **Roster** | Decision → R-080, R-082, R-117 → conjunto unificado de Workers de uma Operation, substituindo os modelos legados separados de festa e loja. |
| **Role** | Decision → R-081, R-085, R-117 → autorização funcional de interface e fluxo atribuída a um Worker; não é credencial de Auth. |
| **Oferta do Bar** | Decision → R-050, R-051, R-093 → associação externa, pertencente a Inventory, de SKU, preço, estoque e disponibilidade a um `barId`. |
| **Ficha** | Decision → R-053, R-054, R-055, R-092 → identificador pré-cobrança pertencente a Order; sua geração não cobra e sua leitura inicia Order/cobrança fora deste domínio. |
| **Ticketing** | Decision → R-020, R-070, R-071, R-072 → capacidade futura e opcional apenas de `EVENT`, nunca pré-condição para consumo em Bar. |

## 3. Aggregate Overview

### 3.1 Operation aggregate

- Decision → R-110, R-115 → `Operation` é a raiz que protege identidade, pertença ao Partner, nome no escopo do Partner, kind e Seller selecionado.
- Decision → R-080, R-081, R-082, R-117 → o roster pertence à Operation; `Worker` é entidade interna desse agregado porque sua pertença, condição ativa e role só têm significado no escopo de uma Operation.
- Decision → R-084 → Partner não é inserido no roster implicitamente e não é tratado como Worker.
- DESIGN DECISION → o agregado guarda apenas referências estáveis `partnerId` e `sellerId`; validações que exigem dados de Partner ou Payment usam contratos de domínio, sem importar entidades externas.
- DESIGN DECISION → a unicidade de nome por Partner é uma invariante do agregado cuja verificação exige uma política/serviço de domínio externo à instância, pois uma única Operation não conhece todas as Operations irmãs.

- DESIGN DECISION → a fronteira existe porque mudanças no roster, no Seller selecionado e nos dados próprios da Operation precisam preservar as invariantes da mesma unidade operacional; isso não implica carregar todos os seus Bars na mesma consistência transacional.

### 3.2 Bar aggregate

- Decision → R-010, R-116 → `Bar` é uma raiz com identidade própria e uma única `ownerOperationId`; sua criação exige uma Operation dona já identificada e nunca cria uma Operation implicitamente.
- Decision → R-050, R-051, R-093 → a identidade do Bar é referenciada independentemente por Inventory e por fluxos de consumo, enquanto oferta e catálogo permanecem fora do agregado.
- Decision → R-112, R-116 → a identidade independente permite que um futuro EVENT referencie o mesmo Bar sem transferir propriedade nem duplicar os dados governados pelo dono.
- DESIGN DECISION → Bar é agregado separado de Operation porque tem identidade e referências externas próprias, pode ser anexado por outro agregado e não requer consistência transacional com toda mudança da Operation.
- DESIGN DECISION → a relação de propriedade é representada no Bar por `ownerOperationId`; a Operation não mantém uma coleção mutável de Bars como parte do seu estado agregado.

- DESIGN DECISION → a fronteira existe porque ativar um Bar para cobrança protege uma condição própria, embora consulte o Seller resolvível da Operation dona; alterações em catálogo, pedidos ou anexos não expandem sua fronteira de consistência.

### 3.3 O que não é um agregado nesta fatia

- Decision → R-011, R-022 → `Store` não existe no modelo-alvo; recebimento é representado pela referência externa a Seller.
- Decision → R-073, R-112, R-116 → “Bar anexado” é uma associação futura mantida pelo EVENT, não uma cópia nem um novo agregado Bar nesta fatia.
- Decision → R-050, R-051, R-093 → oferta não é parte do agregado Bar; é modelo de Inventory associado por `barId`.
- Decision → R-091 → Seller não é agregado deste domínio.
- Decision → R-092 → Ficha e Order não são agregados deste domínio.
- Decision → R-083, R-114 → Promoter, convite e Ticket não são agregados desta fatia.
- DESIGN DECISION → Partner é tratado como agregado de outro slice do contexto Partner; este modelo só retém `partnerId` e usa contrato explícito para validar existência e relação com Seller.

## 4. Aggregate Details

### 4.1 Operation

#### Root, entities, value objects and identifiers

| Elemento | Classificação | Papel |
| --- | --- | --- |
| `Operation` | Aggregate root | Decision → R-110, R-115 → representa a unidade operacional obrigatoriamente pertencente a um Partner. |
| `Worker` | Entity | Decision → R-080, R-082, R-117 → representa um membro do roster de exatamente uma Operation. |
| `OperationId` | Identifier | DESIGN DECISION → identidade opaca e estável do agregado, sem semântica derivada de IDs legados. |
| `PartnerId` | External identifier | Decision → R-110, R-115 → referência obrigatória ao Partner proprietário. |
| `OperationName` | Value object | Decision → R-110 → nome cuja unicidade é avaliada no escopo de `partnerId`. |
| `OperationKind` | Value object / enum | Decision → R-020, R-021, R-072 → conjunto fechado nesta modelagem: `ESTABLISHMENT` e `EVENT`; somente o primeiro é implementado nesta fatia. |
| `SellerId` | External identifier, optional before charge activation | Decision → R-008, R-111, R-113 → referência ao Seller selecionado dentre as relações do Partner; precisa ser resolvível antes de qualquer Bar do dono ser ativado para cobrança. |
| `WorkerId` | Entity identifier | DESIGN DECISION → identidade opaca e estável do vínculo operacional, distinta da credencial mantida por Auth. |
| `WorkerRole` | Value object / enum | Decision → R-081, R-085 → `READER`, `MOUNTER`, `CASHIER`, `MANAGER` ou `DOORMAN`. |
| `WorkerAccessStatus` | Value object | Decision → R-080, R-117 → distingue ao menos a condição ativa necessária ao acesso operacional; demais estados/transições não são definidos pelo packet. |
| `AuthSubjectId` | Optional external identifier | DESIGN DECISION → quando necessário ao contrato com Auth, é uma referência opaca e não uma entidade ou credencial incorporada ao agregado. |

#### Invariants

- Decision → R-115 → `partnerId` é obrigatório durante toda a existência da Operation.
- Decision → R-110 → duas Operations do mesmo Partner não podem ter o mesmo nome; Operations de Partners diferentes podem.
- Decision → R-110 → `EVENT` e `ESTABLISHMENT` podem coexistir sob o mesmo Partner.
- Decision → R-008, R-111 → um `sellerId` selecionado precisa corresponder a uma relação Seller mantida pelo Partner proprietário.
- Decision → R-111, R-113 → os Bars pertencentes à Operation usam esse Seller e nenhum deles pode ser ativado para cobrança enquanto ele não for resolvível.
- Decision → R-071 → uma Operation `ESTABLISHMENT` válida possui de um a muitos Bars próprios e não possui Ticketing.
- Decision → R-020, R-072, R-112 → um futuro `EVENT` poderá ter zero a muitos Bars, próprios e/ou anexados, e Ticketing opcional.
- Decision → R-080, R-082, R-117 → todo Worker do roster pertence a exatamente esta Operation; não existe pertença direta a Bar.
- Decision → R-080, R-117 → somente Worker ativo pode obter acesso operacional no escopo da Operation.
- Decision → R-081, R-085, R-117 → a role do Worker pertence ao conjunto fechado e autoriza somente a interface/fluxo correspondente.
- Decision → R-084 → ser Partner não cria automaticamente um Worker nem acesso operacional.

#### Permitted operations

- Decision → R-110, R-115 → `CreateEstablishment(partnerId, name, ...)` exige Partner existente e nome ainda não usado por outra Operation desse Partner.
- Decision → R-008, R-111 → `SelectSeller(sellerId)` aceita somente Seller relacionado ao Partner proprietário.
- Decision → R-080, R-081, R-082, R-117 → `AddWorkerToRoster(workerId, role, ...)` cria vínculo com esta única Operation e com role válida.
- Decision → R-080, R-117 → `ActivateWorker(workerId)` torna o Worker elegível ao acesso operacional da sua Operation.
- Decision → R-080, R-117 → `DeactivateWorker(workerId)` remove a elegibilidade operacional sem mover o Worker para um Bar ou outra Operation.
- Decision → R-081, R-085, R-117 → `ChangeWorkerRole(workerId, role)` aceita somente uma role do conjunto validado e altera autorização, não credenciais.
- Decision → R-081, R-085, R-117 → `AuthorizeOperationalAction(workerId, action)` exige Worker ativo e aplica o contrato funcional da role.

#### Role authorization contract

| Role | Autorização neste modelo |
| --- | --- |
| `READER` | Decision → R-055, R-085, R-092 → pode acessar a interface de leitura da Ficha; leitura, Order e cobrança continuam fora deste agregado. |
| `MOUNTER` | Decision → R-085, R-092 → pode atuar na entrega pós-pagamento; essa ação não define estado da saga de Order. |
| `CASHIER` | Decision → R-057, R-058, R-081, R-085 → pode iniciar Ficha/venda presencial de consumo no v1; a venda pertence a Order. |
| `MANAGER` | Decision → R-081, R-085, R-117 → pode gerir a Operation e seu roster. |
| `DOORMAN` | Decision → R-081, R-085 → preserva acesso à futura interface de check-in, sem vender ingresso e sem trazer Ticketing para esta fatia. |

#### Lifecycle and unresolved points

- Decision → R-020, R-071, R-072 → esta fatia permite criar apenas kind `ESTABLISHMENT`; `EVENT` é um valor reservado para evolução compatível, não uma operação implementada agora.
- Decision → R-023 → não existe estado de Operation “aberta/fechada” que bloqueie Ficha ou consumo no v1.
- MISSING REQUIREMENT → R-071 exige `ESTABLISHMENT` com `1..N` Bars, mas o packet não define se a criação deve receber o primeiro Bar atomicamente, usar um estágio de configuração ou adotar coordenação entre os agregados. O modelo exige que o resultado de negócio “ESTABLISHMENT criado e utilizável” já tenha pelo menos um Bar, sem inventar mecanismo ou estado intermediário.
- MISSING REQUIREMENT → o packet não define normalização, sensibilidade a maiúsculas/minúsculas, tamanho ou regras lexicais de `OperationName`; somente a unicidade por Partner pode ser afirmada por R-110.
- MISSING REQUIREMENT → o packet não autoriza troca de Partner nem mudança de kind; por isso essas operações não fazem parte do modelo, sem declarar que são impossíveis para sempre.
- MISSING REQUIREMENT → o packet não define substituição/remoção de Seller nem o efeito disso sobre Bars já ativos e cobranças em curso.
- MISSING REQUIREMENT → R-080 e R-117 exigem condição ativa, mas não definem estados adicionais, expiração, reativação, remoção ou transições completas do Worker.
- MISSING REQUIREMENT → o packet não define se uma pessoa pode possuir vínculos Worker distintos em mais de uma Operation; “cada Worker pertence a exatamente uma Operation” não resolve a cardinalidade da pessoa/identidade externa para vínculos Worker.

### 4.2 Bar

#### Root, value objects and identifiers

| Elemento | Classificação | Papel |
| --- | --- | --- |
| `Bar` | Aggregate root | Decision → R-010, R-021, R-116 → ponto de consumo pertencente a uma única Operation dona. |
| `BarId` | Identifier | Decision → R-050, R-051, R-093 → identidade estável usada como referência por Inventory e fluxos de consumo. |
| `OwnerOperationId` | Aggregate reference | Decision → R-010, R-116 → referência obrigatória e única à Operation dona. |
| `ChargeActivationStatus` | Value object | Decision → R-113 → representa somente se o Bar foi ou não ativado para cobrança; não representa horário de funcionamento. |

- DESIGN DECISION → o agregado não contém entidade interna no escopo disponível; catálogo, Worker, Seller, Ficha e Ticket são referências ou modelos externos.
- MISSING REQUIREMENT → o packet não informa atributos descritivos do Bar, como nome, descrição, localização, código público ou regras de unicidade; eles não são inventados.

#### Invariants

- Decision → R-010, R-021, R-116 → todo Bar tem exatamente uma Operation dona já identificada; `CreateBar` nunca cria uma Operation.
- Decision → R-111, R-116 → o Seller aplicável ao Bar é sempre resolvido a partir da Operation dona; o Bar não seleciona Seller próprio.
- Decision → R-113 → um Bar só pode ser ativado para cobrança quando o Seller da Operation dona for resolvível.
- Decision → R-112, R-116 → anexar o Bar a um EVENT não altera `ownerOperationId`, Seller nem roster aplicável.
- Decision → R-051, R-112, R-116 → anexar o Bar não copia a oferta mantida por Inventory.
- Decision → R-070 → consumo no Bar não depende de Ticket nem admite `requiresValidTicket` ou equivalente.
- Decision → R-023 → `ChargeActivationStatus` não pode ser usado como gate geral de expediente/aberto/fechado para geração ou leitura de Ficha.

#### Permitted operations

- Decision → R-010, R-021, R-116 → `CreateBar(ownerOperationId, ...)` exige Operation dona existente e mantém criação distinta de `CreateEstablishment`.
- Decision → R-113 → `ActivateForCharging()` só conclui após resolver um Seller válido na Operation dona.
- Decision → R-057, R-058, R-085, R-092 → o Bar pode ser informado a Order numa venda presencial iniciada por `CASHIER`, mas a operação de venda não é método nem estado do agregado Bar.
- Decision → R-055, R-085, R-092 → o Bar pode ser informado a Order na leitura executada por `READER`, mas Ficha, Order e efeitos da leitura ficam fora do agregado.

#### Lifecycle and unresolved points

```text
NOT_ACTIVATED_FOR_CHARGING -- ActivateForCharging [owner Seller resolvable] --> ACTIVATED_FOR_CHARGING
```

- Decision → R-113 → a única transição sustentada pelo packet é ativar para cobrança mediante Seller resolvível na Operation dona.
- MISSING REQUIREMENT → o packet não define desativação, reativação, arquivamento/exclusão, mudança de Operation dona nem seus efeitos; nenhuma dessas transições é criada silenciosamente.
- MISSING REQUIREMENT → R-113 usa “ligado ou ativado para cobrança”, mas não esclarece se ligação e ativação são sinônimos ou duas transições; o modelo usa uma única capacidade mínima e não cria dois estados sem evidência.

## 5. Relationships and Cardinalities

| Relação | Cardinalidade | Propriedade e semântica |
| --- | --- | --- |
| Partner → Operation | `1:N`; cada Operation → exatamente `1` Partner | Decision → R-110, R-115 → Partner é proprietário de negócio; Operation retém `partnerId`, sem incorporar o agregado Partner. |
| Partner → Seller | `1:N` | Decision → R-005, R-111 → Partner mantém relações com Sellers e não há teto legado de um único Seller PF; Seller permanece em Payment. |
| Operation → Seller | `0..1` durante configuração; `1` resolvível antes da ativação de qualquer Bar | Decision → R-008, R-111, R-113 → Operation seleciona a referência dentre Sellers do Partner; Bar herda a resolução, não a propriedade do Seller. |
| `ESTABLISHMENT` → Bar próprio | `1:N`; Bar → exatamente `1` Operation dona | Decision → R-021, R-071, R-116 → propriedade é da Operation, embora Bar seja agregado independente. |
| futuro `EVENT` → Bar próprio/anexado | `0:N` | Decision → R-020, R-072, R-112 → EVENT poderá combinar Bars que possui com referências a Bars alheios. |
| futuro `EVENT` → Bar anexado | `0:N`; origem: qualquer Operation/Partner | Decision → R-112, R-116 → anexo é referência sem transferência de propriedade ou responsabilidades. |
| Operation → Worker | `0:N`; Worker → exatamente `1` Operation | Decision → R-080, R-082, R-117 → Operation possui o roster; Bar apenas usa o roster do dono. |
| Operation dona → Bars visíveis ao Worker | todos os Bars próprios | Decision → R-080, R-117 → Worker ativo vê os Bars pertencentes à sua Operation, não todos os Bars que um EVENT eventualmente anexa. |
| Bar → oferta de Inventory | referência externa por `barId` | Decision → R-050, R-051, R-093 → Inventory possui SKU, preço, estoque e disponibilidade; Bar não possui cópia da oferta. |
| Partner ↔ Worker | atores distintos | Decision → R-084 → propriedade como Partner não implica vínculo Worker. |
| Promoter ↔ Worker | conceitos distintos | Decision → R-083 → Promoter pertence ao futuro Ticketing e não ao roster operacional. |

- DESIGN DECISION → `1:N` de propriedade não torna Bar entidade interna de Operation; a fronteira foi separada para suportar identidade estável, referências externas e anexos futuros.
- MISSING REQUIREMENT → o packet não define quantos EVENTs podem anexar o mesmo Bar, simultaneamente ou ao longo do tempo, nem vigência/conflito do anexo; somente `EVENT → 0..N Bars anexados` é afirmado.
- MISSING REQUIREMENT → o packet não define mínimos de Seller no Partner fora da precondição de ativação, nem se uma Operation pode existir indefinidamente sem seleção.

## 6. Cross-context Boundaries

### Partner

- Decision → R-001, R-110, R-115 → este domínio conhece `partnerId` como proprietário obrigatório da Operation e consulta existência e unicidade de nome no seu escopo.
- Decision → R-008, R-111 → este domínio precisa validar que o `sellerId` selecionado pertence às relações do Partner.
- Decision → R-084 → este domínio não presume que Partner seja Worker.
- DESIGN DECISION → não importa nem replica a entidade Partner; usa identificador estável e contratos explícitos de existência, unicidade e elegibilidade de Seller.

### Payment

- Decision → R-008, R-091, R-111 → este domínio conhece somente `sellerId` e a capacidade de verificar/resolver o Seller selecionado; não possui Seller nem detalhes IOPay.
- Decision → R-059, R-111, R-113 → ativação e cobrança de Bar dependem do Seller resolvível da Operation dona.
- Decision → R-111, R-116 → no futuro, ingresso usa Seller do EVENT e consumo usa Seller da Operation dona do Bar anexado.

### Inventory

- Decision → R-050, R-051, R-093 → este domínio fornece `barId` estável; Inventory possui SKU, preço, estoque, disponibilidade e oferta associada.
- Decision → R-051, R-112, R-116 → anexo futuro reutiliza a oferta existente por `barId`, sem catálogo no EVENT ou no agregado Bar.

### Order

- Decision → R-053, R-054, R-055, R-056, R-092 → este domínio fornece `operationId`, `barId`, Seller resolvível e autorização de Worker; Order possui Ficha, leitura, Order, saga, caixa e montagem.
- Decision → R-057, R-058, R-085, R-092 → `CASHIER` e `MOUNTER` são autorizações do roster, não proprietários dos estados dos fluxos de venda ou entrega.
- Decision → R-057, R-070 → em consumo futuro de EVENT, eventual identificador de pulseira informado por `CASHIER` é somente dado operacional encaminhado ao fluxo externo; não prova Ticket e não autoriza este domínio a exigir Ticket.
- Decision → R-023 → este domínio não oferece gate geral aberto/fechado para bloquear geração ou leitura de Ficha.

### Auth

- Decision → R-080, R-090, R-117 → este domínio possui o vínculo Worker–Operation, role e condição ativa; Auth possui identidade, credenciais, access code, login, sessão e JWT.
- Decision → R-080, R-117 → o contrato de identidade operacional precisa preservar `workerId`, `operationId` e condição ativa suficiente para aplicar escopo e autorização.
- DESIGN DECISION → eventual `authSubjectId` é opaco e não permite que detalhes de Auth vazem para o agregado Operation.

### Ticketing

- Decision → R-020, R-071, R-072 → este domínio sabe apenas que Ticketing é capacidade opcional futura de `EVENT` e é proibida em `ESTABLISHMENT`.
- Decision → R-054, R-070 → Ticketing não controla acesso ao catálogo nem consumo em Bar.
- Decision → R-083, R-114 → convite, `requiresInvite`, Ticket, Promoter e check-in permanecem propriedade de Ticketing; apenas a role `DOORMAN` é preservada no roster.

## 7. Domain Operations

### Operações próprias desta fatia

1. **Criar ESTABLISHMENT**
   - Decision → R-110, R-115 → requer Partner existente e nome único dentro dele.
   - Decision → R-021, R-071 → produz uma Operation `ESTABLISHMENT` que, quando válida/utilizável, possui pelo menos um Bar e nenhum Ticketing.
   - Decision → R-010, R-021 → não transforma o conceito legado Shop em Operation.

2. **Criar Bar sob Operation**
   - Decision → R-010, R-021, R-116 → requer `ownerOperationId` existente e cria somente Bar.
   - Decision → R-050, R-051, R-093 → produz `barId` estável para associação externa da oferta, sem criar catálogo.

3. **Selecionar Seller da Operation**
   - Decision → R-008, R-111 → aceita somente Seller relacionado ao Partner proprietário.
   - Decision → R-111, R-113 → passa a ser a fonte do recebedor para todos os Bars próprios.

4. **Ativar Bar para cobrança**
   - Decision → R-113 → requer Seller resolvível na Operation dona.
   - Decision → R-111, R-116 → usa sempre o Seller do dono, inclusive se o Bar vier a ser anexado por EVENT alheio.

5. **Gerir roster**
   - Decision → R-080, R-082, R-117 → adiciona/ativa/desativa Worker somente no escopo de uma Operation, sem roster por Bar.
   - Decision → R-081, R-085, R-117 → atribui role validada e usa role como autorização funcional.
   - Decision → R-084 → não inclui Partner automaticamente.

6. **Autorizar uma ação operacional**
   - Decision → R-080, R-081, R-085, R-117 → exige Worker ativo, pertencente à Operation correta e com role que autoriza a interface/fluxo.
   - Decision → R-090, R-092 → autenticação ocorre em Auth e a execução de Ficha/venda/leitura/montagem ocorre em Order; este domínio decide apenas escopo e autorização de negócio.

### Operação futura preservada, não implementada

7. **Anexar Bar existente a EVENT**
   - Decision → R-073, R-112, R-116 → EVENT registra referência a `barId` de qualquer Operation/Partner, sem criar outro Bar nem transferir propriedade.
   - Decision → R-051, R-111, R-112, R-116, R-117 → catálogo, Seller e roster continuam sendo os do Bar e de sua Operation dona.
   - Decision → R-070 → o anexo não introduz gate de Ticket para consumo.

### Ações delegadas

- Decision → R-053, R-054, R-055, R-056, R-092 → gerar/ler Ficha e criar/cobrar Order são comandos de Order/Payment, não operações de Operation/Bar.
- Decision → R-057, R-058, R-092 → iniciar venda presencial é comando de Order autorizado para `CASHIER`, não mutação do Bar.
- Decision → R-050, R-051, R-093 → manter oferta é comando de Inventory associado a `barId`.

## 8. Domain Events

DESIGN DECISION → os eventos abaixo representam transições de negócio que podem interessar a outras fronteiras; nomes e payloads técnicos definitivos serão definidos apenas numa etapa posterior.

| Fato de domínio | Quando ocorre | Justificativa |
| --- | --- | --- |
| `OperationSellerSelected` | uma Operation passa a ter um Seller selecionado e validado no Partner | Decision → R-008, R-111, R-113 → a seleção muda o recebedor resolvido para seus Bars e a elegibilidade de ativação. |
| `BarActivatedForCharging` | um Bar cruza de não ativado para ativado após resolver o Seller do dono | Decision → R-113 → é uma transição operacional real, não mero CRUD, e libera participação em cobrança. |
| `WorkerOperationalAccessActivated` | um Worker passa à condição ativa no roster de uma Operation | Decision → R-080, R-117 → a transição muda concretamente sua elegibilidade de acesso operacional e interessa ao contrato com Auth. |
| `WorkerOperationalAccessDeactivated` | um Worker deixa a condição ativa | Decision → R-080, R-117 → a transição revoga elegibilidade operacional sem alterar credenciais internamente. |
| futuro `BarAttachedToEvent` | um EVENT passa a referenciar um Bar existente | Decision → R-073, R-112, R-116 → é fato de associação relevante que preserva dono, Seller, catálogo e roster; não é implementado nesta fatia. |

- Decision → R-053, R-054, R-055, R-056, R-057, R-058, R-092 → não são emitidos eventos de Operation/Bar para representar estados internos de Ficha, venda, Order, cobrança ou montagem.
- DESIGN DECISION → `OperationCreated`, `BarCreated` e alterações meramente cadastrais não são propostas aqui, pois o packet não demonstra reação de negócio que justifique eventos além de CRUD.
- MISSING REQUIREMENT → a troca de Seller e seus efeitos não estão definidos; portanto não se propõe evento de `SellerChanged` nem política para cobranças/Bars ativos.

## 9. Future EVENT Compatibility

- Decision → R-012, R-020, R-110, R-115 → `OperationKind` já admite `EVENT`, com o mesmo `OperationId`, `partnerId` obrigatório e regra de nome único por Partner.
- Decision → R-020, R-072, R-112 → o futuro EVENT pode ter somente Ticketing, somente Bars, ambos ou nenhum, mantendo `0..N` Bars.
- Decision → R-112, R-116 → EVENT pode possuir Bars e manter referências a Bars de outras Operations, inclusive de outro Partner.
- Decision → R-051, R-112, R-116 → o anexo usa `barId`; não copia Bar nem catálogo.
- Decision → R-111, R-116 → o Seller do ingresso será o Seller do EVENT, enquanto o Seller do consumo será resolvido pela Operation dona de cada Bar.
- Decision → R-117 → o roster aplicável ao Bar anexado continua sendo o da Operation dona; Worker do EVENT anexador não passa a possuir o Bar.
- Decision → R-070, R-071, R-072 → Ticketing continua proibido em ESTABLISHMENT e nunca se torna condição para consumo em Bar.
- Decision → R-081, R-083, R-085, R-114 → `DOORMAN` permanece como role futura, enquanto Promoter, convite, `requiresInvite`, Ticket e check-in permanecem fora deste modelo.
- DESIGN DECISION → a coleção de `attachedBarIds` pertencerá conceitualmente ao futuro agregado EVENT/Operation anexador; o Bar não armazenará `eventId` como propriedade singular.
- MISSING REQUIREMENT → vigência, remoção, conflitos, exclusividade e autorização para anexar Bar alheio devem ser definidos antes de implementar EVENT.

## 10. Rejected Models

- Decision → R-011, R-022 → **Store como agregado** é rejeitado porque recebimento pertence a Seller/Payment e Store não representa a unidade operacional alvo.
- Decision → R-010, R-021 → **Shop como Operation** é rejeitado porque Shop corresponde somente a Bar; criar Bar não cria Operation.
- Decision → R-012, R-115 → **EVENT sem Partner** é rejeitado porque toda Operation tem proprietário obrigatório.
- Decision → R-005, R-111 → **um único Seller PF por Partner** é rejeitado por reintroduzir teto legado incompatível com Partner `1:N` Sellers.
- Decision → R-080, R-082, R-117 → **Worker possuído por Bar** é rejeitado porque o roster é único e escopado à Operation.
- Decision → R-008, R-091, R-111 → **Seller possuído por Bar** é rejeitado porque Seller pertence a Payment e é selecionado pela Operation; o Bar apenas herda a resolução do dono.
- Decision → R-073 → **tabela/entidade `party_shop` como modelo de domínio** é rejeitada; preserva-se apenas o fato futuro “EVENT anexa Bar”.
- Decision → R-112, R-116 → **copiar Bar ao anexá-lo** é rejeitado porque quebraria identidade, propriedade e roteamento de Seller.
- Decision → R-051, R-112, R-116 → **copiar catálogo para EVENT** é rejeitado porque oferta permanece associada ao Bar em Inventory.
- Decision → R-111, R-116, R-117 → **usar Seller ou roster do EVENT anexador no consumo** é rejeitado; prevalece a Operation dona do Bar.
- Decision → R-070 → **`requiresValidTicket` no Bar** é rejeitado porque Ticket não é precondição de consumo.
- Decision → R-023 → **Operation aberta/fechada como gate de Ficha** é rejeitada no v1.
- Decision → R-082, R-117 → **rosters separados para loja e festa** são rejeitados em favor de Worker único por Operation.
- Decision → R-081, R-117 → **role apenas decorativa** é rejeitada; role precisa autorizar a interface e o fluxo correspondentes.
- Decision → R-083 → **Promoter como Worker** é rejeitado porque Promoter pertence ao futuro Ticketing.
- Decision → R-024, R-100 → **comportamento condicionado a IDs, CPF, access code ou configuração hardcoded** é rejeitado.

## 11. Traceability Matrix

| Domain concept / invariant | Requirement(s) | Modeling location |
| --- | --- | --- |
| Partner é o contratante/Owner legado | R-001 | §2; §6 Partner |
| Sem teto de um Seller PF | R-005 | §5; §10 |
| Relação Partner–Seller e seleção pela Operation | R-008 | §4.1; §6 Payment; §7 |
| Shop corresponde a Bar; criações distintas | R-010 | §1; §3.2; §4.2; §10 |
| Store eliminado como agregado | R-011 | §1; §3.3; §10 |
| EVENT sempre com Partner e adiado | R-012 | §2; §9; §10 |
| EVENT como Operation com Ticketing opcional/Bars | R-020 | §1; §4.1; §9 |
| ESTABLISHMENT com Bars; Shop não é Operation | R-021 | §2; §4.2; §7 |
| Store/recebimento separado de Operation | R-022 | §1; §3.3; §10 |
| Sem gate aberto/fechado no v1 | R-023 | §1; §4.1; §4.2; §10 |
| Sem comportamento por IDs legados | R-024 | §1; §10 |
| Oferta pertencente a Inventory e associada ao Bar | R-050 | §1; §2; §6 Inventory |
| Catálogo reutilizado por Bar/anexo | R-051 | §3.2; §6 Inventory; §9 |
| Ficha pré-cobrança em ESTABLISHMENT | R-053 | §1; §6 Order; §7 ações delegadas — not modeled in this slice |
| Ficha pré-cobrança sem gate de Ticket em EVENT | R-054 | §1; §6 Order/Ticketing — not modeled in this slice |
| Leitura de Ficha inicia Order/cobrança | R-055 | §2; §4.2; §6 Order — not modeled in this slice |
| Leitura de EVENT segue Order/Payment | R-056 | §6 Order; §7 ações delegadas — not modeled in this slice |
| CASHIER v1 e pulseira não prova Ticket | R-057 | §1; §4.1; §7 — fluxo de venda not modeled in this slice |
| Venda presencial iniciada por CASHIER | R-058 | §4.1; §6 Order; §7 — not modeled in this slice |
| Cobrança exige Seller resolvível | R-059 | §6 Payment; §7 |
| Ticket nunca é gate de consumo | R-070 | §4.2; §6 Ticketing; §9; §10 |
| ESTABLISHMENT tem `1..N` Bars e sem Ticketing | R-071 | §1; §4.1; §5; §9 |
| Combinações futuras de EVENT | R-072 | §1; §4.1; §9 |
| Anexo EVENT–Bar sem legado `party_shop` | R-073 | §3.3; §7; §8; §10 |
| Worker ativo e escopado à Operation | R-080 | §3.1; §4.1; §6 Auth; §7 |
| Conjunto fechado de roles | R-081 | §4.1; §7; §10 |
| Worker unificado para loja/festa | R-082 | §3.1; §4.1; §10 |
| Promoter distinto de Worker | R-083 | §3.3; §6 Ticketing; §10 |
| Partner distinto de Worker | R-084 | §3.1; §5; §6 Partner; §10 |
| Roles mapeadas aos fluxos | R-085 | §4.1 role contract; §7 |
| Auth possui identidade/credenciais/JWT | R-090 | §1; §6 Auth |
| Payment possui Seller/detalhes financeiros | R-091 | §1; §3.3; §6 Payment |
| Order possui Ficha, venda, saga e montagem | R-092 | §1; §4; §6 Order; §7 — detalhes not modeled in this slice |
| Inventory possui oferta | R-093 | §1; §3.2; §6 Inventory |
| Sem hardcodes legados | R-100 | §1; §10 |
| Partner `1:N` Operations, nome e kinds | R-110 | §2; §4.1; §5; §9 |
| Seller por Operation e roteamento pelo dono | R-111 | §2; §4; §5; §6 Payment; §9 |
| EVENT com Bars próprios/anexados | R-112 | §3.2; §4; §5; §9 |
| Seller exigido para ativar Bar | R-113 | §4.1; §4.2; §6 Payment; §7; §8 |
| `requiresInvite` reservado a Ticketing | R-114 | §1; §6 Ticketing; §9 — not modeled in this slice |
| Toda Operation exige Partner | R-115 | §1; §3.1; §4.1; §5; §9 |
| Anexo cross-Operation/cross-Partner sem transferência | R-116 | §2; §3.2; §4.2; §5; §9 |
| Worker/role/roster da Operation dona | R-117 | §3.1; §4.1; §5; §6 Auth; §9 |

## 12. Domain Diagram

```mermaid
flowchart LR
    subgraph PARTNER["Partner slice — external aggregate"]
        P["Partner\npartnerId"]
    end

    subgraph OPERATION["Aggregate: Operation"]
        O["Operation root\noperationId\npartnerId\nname\nkind\nsellerId?"]
        W["Worker entity\nworkerId\nrole\naccessStatus"]
        O -->|"roster 0..N"| W
    end

    subgraph BAR["Aggregate: Bar"]
        B["Bar root\nbarId\nownerOperationId\nchargeActivationStatus"]
    end

    subgraph FUTURE["Future EVENT capability — not implemented"]
        E["EVENT Operation"]
        A["attachedBarIds 0..N"]
        E --> A
    end

    PAY["Payment\nSeller"]
    INV["Inventory\nBar offer"]
    ORD["Order\nFicha / Order / sale"]
    AUTH["Auth\nidentity / credentials / JWT"]
    TKT["Ticketing future\nTicket / invite / Promoter"]

    P -->|"owns 1..N"| O
    O -->|"owns 1..N for ESTABLISHMENT"| B
    O -.->|"sellerId resolves"| PAY
    B -.->|"barId"| INV
    B -.->|"barId + owner's Seller"| ORD
    W -.->|"operational identity contract"| AUTH
    A -.->|"references; no ownership transfer"| B
    E -.->|"optional capability"| TKT
```

### Diagram reading rules

- Decision → R-010, R-116 → a seta Operation–Bar expressa propriedade de negócio; os subgraphs separados expressam fronteiras de agregado distintas.
- Decision → R-112, R-116 → a linha de anexo é referência, não propriedade nem duplicação.
- Decision → R-050, R-051, R-090, R-091, R-092, R-093 → linhas tracejadas atravessam bounded contexts por IDs/contratos, sem importar entidades externas.
- Decision → R-070, R-071, R-072 → Ticketing é futuro, opcional somente para EVENT e independente do consumo em Bar.

## Final validation

| Check | Result |
| --- | --- |
| Toda invariante de negócio aponta para `R-XXX`? | Sim. Invariantes estão em §4 e todas usam `Decision → R-XXX → rationale`. |
| Foi introduzido comportamento sem evidência? | Não. Escolhas técnicas estão marcadas `DESIGN DECISION`; lacunas estão marcadas `MISSING REQUIREMENT`. |
| Relação de banco foi confundida com ownership/agregado? | Não. Operation possui Bars no negócio, mas Operation e Bar são agregados separados. |
| Store foi recriada? | Não. Está explicitamente rejeitada. |
| Bar passou a possuir Worker? | Não. Worker integra o roster de Operation. |
| Bar passou a possuir Seller? | Não. Seller pertence a Payment e é selecionado pela Operation dona. |
| EVENT poderá anexar Bar de outra Operation? | Sim, por referência a `barId`. |
| Essa outra Operation poderá pertencer a outro Partner? | Sim; a propriedade original permanece intacta. |
| Ticketing permaneceu fora da implementação desta fatia? | Sim. Apenas compatibilidade e limites são descritos. |
