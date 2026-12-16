# Context packet — Operation + Bar

> Recorte: Operation + Bar, com `ESTABLISHMENT` como primeira fatia de implementação e com somente as restrições mínimas necessárias para não bloquear `EVENT`/Ticketing depois. (R-010, R-020, R-021, R-071, R-072)

## 1. Objective

- Delimitar o modelo de negócio de Operation e Bar que deve ser implementado primeiro para estabelecimentos permanentes, preservando a distinção entre criar uma Operation e criar um Bar. (R-010, R-021, R-071)
- Fixar propriedade, cardinalidades, Seller e roster de modo que um futuro `EVENT` possa possuir ou anexar Bars sem mudar quem recebe, quem trabalha ou quem mantém o catálogo de cada Bar. (R-111, R-112, R-116, R-117)
- Manter fora desta fatia os comportamentos internos de auth, inventory, order, payment e Ticketing; entram aqui somente as identidades e responsabilidades que atravessam a fronteira de Operation/Bar. (R-090, R-091, R-092, R-093)

## 2. Ubiquitous language

| Termo | Significado neste packet | Origem |
|---|---|---|
| **Partner** | Pessoa física contratante, correspondente ao `Owner` legado, que possui Operations e mantém a relação com seus Sellers. | R-001, R-110, R-111 |
| **Operation** | Unidade operacional pertencente obrigatoriamente a um Partner, identificada dentro dele por nome único e por um dos kinds `ESTABLISHMENT` ou `EVENT`. | R-110, R-115 |
| **ESTABLISHMENT** | Operation permanente composta por um ou mais Bars e sem Ticketing. | R-021, R-071 |
| **EVENT** | Operation correspondente à `Party` legada; pertence a um Partner e poderá combinar Ticketing opcional com zero ou mais Bars. | R-012, R-020, R-072 |
| **Bar** | Ponto de consumo correspondente ao `Shop` legado; fica sob uma Operation dona e é a identidade usada para relacionar catálogo e fluxos de consumo. | R-010, R-021, R-050, R-093 |
| **Operation dona** | Operation à qual o Bar pertence; ela determina o Seller e o roster aplicáveis ao consumo do Bar, mesmo quando o Bar é anexado a um EVENT alheio. | R-111, R-112, R-116, R-117 |
| **Bar anexado** | Bar existente que um EVENT referencia para oferecer consumo, sem transferir sua propriedade e sem copiar seu catálogo. | R-073, R-112, R-116 |
| **Seller** | Recebedor externo mantido por payment; o Partner mantém a relação com seus Sellers, a Operation seleciona um `sellerId` e seus Bars o herdam. | R-008, R-091, R-111 |
| **Worker** | Integrante ativo do roster de exatamente uma Operation; sua role autoriza a interface operacional disponível, não cria escopo próprio por Bar. | R-080, R-082, R-117 |
| **Roster** | Conjunto unificado de Workers de uma Operation, substituindo os modelos legados separados de festa e loja. | R-080, R-082, R-117 |
| **Oferta do Bar** | Associação de SKU, preço, estoque e disponibilidade mantida por inventory para um Bar. | R-050, R-051, R-093 |
| **Ficha** | Identificador pré-cobrança pertencente a order; sua geração não cobra, e sua leitura dispara o Order e a cobrança fora de partner. | R-053, R-054, R-055, R-092 |
| **Ticketing** | Capacidade opcional futura de uma Operation `EVENT`; não pertence a `ESTABLISHMENT` e não é pré-condição para consumo em Bar. | R-020, R-070, R-071, R-072 |

## 3. Global invariants

- Toda Operation pertence a exatamente um Partner; criar uma Operation sem Partner é inválido. (R-115)
- Um Partner pode possuir N Operations, e o nome de uma Operation é único apenas dentro do seu Partner; `EVENT` e `ESTABLISHMENT` podem coexistir para o mesmo Partner. (R-110)
- Todo Bar pertence a uma Operation dona; criar um Bar não cria implicitamente uma Operation. (R-010, R-021, R-116)
- `ESTABLISHMENT` possui de 1 a N Bars e não possui Ticketing. (R-071)
- `EVENT` poderá ter de 0 a N Bars, próprios e/ou anexados, sem que isso altere a propriedade dos Bars anexados. (R-020, R-072, R-112, R-116)
- O Seller de um Bar é sempre o Seller selecionado pela Operation dona; anexar o Bar a outro EVENT ou Partner não muda o recebedor do consumo. (R-111, R-116)
- Um Bar não pode ser ligado ou ativado para cobrança se a Operation dona não tiver um Seller resolvível. (R-113)
- Catálogo e roster permanecem, respectivamente, associados ao Bar e à sua Operation dona; o EVENT que anexa o Bar não copia o catálogo nem substitui os Workers. (R-112, R-116, R-117)
- Um Worker pertence a exatamente uma Operation, precisa estar ativo no acesso operacional e vê os Bars pertencentes à sua Operation; roles apenas autorizam as telas e fluxos correspondentes. (R-080, R-117)
- Partner é ator de gestão e não é Worker da Operation. (R-084)
- Consumo em Bar de `EVENT` não exige Ticket e não admite uma flag `requiresValidTicket` ou equivalente. (R-070)

## 4. In-scope rules

### 4.1 Operation — primeira fatia `ESTABLISHMENT`

- A primeira fatia cria e mantém Operations `ESTABLISHMENT`; a implementação de `EVENT` fica adiada, mas seu kind e suas relações futuras não podem ser impedidos pelo modelo atual. (R-020, R-071, R-072)
- Ao criar uma Operation, deve haver Partner e o nome não pode repetir o de outra Operation do mesmo Partner. (R-110, R-115)
- `ESTABLISHMENT` representa o estabelecimento permanente, não o `Shop` nem a `Store` legados, e deve comportar de 1 a N Bars. (R-021, R-022, R-071)
- `EVENT` e `ESTABLISHMENT` são kinds compatíveis dentro do mesmo Partner, não categorias mutuamente exclusivas para o contratante. (R-110)
- A Operation seleciona um Seller dentre as relações de Seller do Partner; seus Bars usam essa seleção para o recebimento do consumo. (R-008, R-111)

### 4.2 Bar

- Criar o equivalente ao `Shop` legado significa criar um Bar sob uma Operation já identificada, e não criar uma nova Operation. (R-010, R-021)
- O Bar é o ponto estável de referência para a oferta de consumo mantida por inventory. (R-050, R-051, R-093)
- A ligação ou ativação operacional do Bar depende de `sellerId` resolvível na Operation dona. (R-113)
- A fatia inclui a role `CASHIER`; ela pode iniciar a venda presencial de consumo, mas Ficha, Order e registro da venda continuam pertencendo a order. (R-057, R-058, R-092)
- A pulseira informada pelo `CASHIER` em consumo de `EVENT` é apenas um identificador operacional e não prova nem exige a existência de Ticket. (R-057, R-070)
- Nenhum gate geral de “aberto/fechado” ou horário de funcionamento deve controlar geração ou leitura de Ficha no v1. (R-023)

### 4.3 Worker e roster

- Há um único conceito de Worker para loja e festa, sempre escopado à Operation; não há roster independente por Bar. (R-080, R-082, R-117)
- O conjunto validado de roles é `READER`, `MOUNTER`, `CASHIER`, `MANAGER` e `DOORMAN`; `CASHIER` participa do v1 e `DOORMAN` preserva o fluxo futuro de Ticketing. (R-081, R-085)
- A role define autorização de interface e de fluxo, enquanto credencial, login e JWT são responsabilidade de auth. (R-080, R-090, R-117)
- A distribuição funcional das roles deve preservar este contrato. (R-081, R-085)

| Role | Escopo funcional preservado | Origem |
|---|---|---|
| `READER` | Lê a Ficha no fluxo de Bar; a leitura e seus efeitos pertencem a order/payment. | R-055, R-085, R-092 |
| `MOUNTER` | Atua na entrega pós-pagamento; essa entrega não é o estado `COMPLETED` da saga de order. | R-085, R-092 |
| `CASHIER` | Emite/inicia Ficha ou venda presencial de consumo e faz parte do v1. | R-057, R-058, R-081, R-085 |
| `MANAGER` | Gere a Operation e seu roster. | R-081, R-085, R-117 |
| `DOORMAN` | Autoriza a interface futura de check-in de Ticketing; não vende ingresso. | R-081, R-085 |

## 5. Relationships and cardinalities

| Relação | Cardinalidade/regra | Origem |
|---|---|---|
| Partner → Operation | `1:N`; cada Operation tem exatamente um Partner. | R-110, R-115 |
| Partner → Seller | `1:N`; não existe o teto legado de um único Seller PF. | R-005, R-111 |
| Operation → Seller | A Operation seleciona um Seller relacionado ao seu Partner; sem Seller resolvível, nenhum Bar dessa Operation pode ser ativado para cobrança. | R-008, R-111, R-113 |
| `ESTABLISHMENT` → Bar próprio | `1:N`. | R-021, R-071 |
| `EVENT` → Bar próprio ou anexado | `0:N`; pode combinar Bars próprios e Bars anexados. | R-020, R-072, R-112 |
| Bar → Operation dona | Cada Bar pertence a exatamente uma Operation dona. | R-010, R-116 |
| `EVENT` → Bar anexado | `0:N`; o Bar pode vir de qualquer Operation, inclusive de outro Partner. | R-112, R-116 |
| Operation → Worker | Cada Worker pertence a exatamente uma Operation e não a um Bar. | R-080, R-082, R-117 |
| Bar → oferta de inventory | O Bar é a referência da oferta; SKU, preço, estoque e disponibilidade permanecem em inventory. | R-050, R-051, R-093 |
| Partner ↔ Worker | São atores distintos; ser Partner não torna alguém Worker. | R-084 |
| Promoter ↔ Worker | Promoter pertence ao futuro Ticketing e não é Worker do roster operacional. | R-083 |

## 6. Cross-context contracts

### auth

- O contexto partner mantém o Partner e o roster de Worker como relações de negócio, enquanto identidade, credenciais, access code, login e JWT são responsabilidade de auth. (R-080, R-084, R-090)
- A identidade operacional entregue por auth precisa preservar a Operation e a condição ativa do Worker para que partner aplique escopo e role. (R-080, R-117)

### payment

- payment é dono de Seller e dos detalhes IOPay; partner retém somente `sellerId` e as relações Partner → Sellers → seleção pela Operation. (R-008, R-091, R-111)
- O contrato de ativação do Bar exige Seller resolvível na Operation dona, e qualquer cobrança de consumo deve resolver esse mesmo Seller. (R-059, R-111, R-113)
- Em um futuro `EVENT` com Bar anexado, ingresso usa o Seller da própria `EVENT`, enquanto Ficha de consumo usa o Seller da Operation dona do Bar. (R-111, R-116)

### inventory

- inventory é dono de SKU, preço, estoque e disponibilidade da oferta, usando o Bar como identidade de associação. (R-050, R-051, R-093)
- Anexar um Bar a um `EVENT` referencia a oferta existente e nunca cria uma cópia de catálogo no EVENT. (R-051, R-112, R-116)

### order

- Ficha, Order, leitura, saga de pagamento, venda de caixa e fila de montagem pertencem a order; partner fornece somente Operation, Bar, Seller resolvível e roster/role necessários ao fluxo. (R-092, R-111, R-113)
- Gerar Ficha não cobra; a leitura cria o Order e dispara a cobrança usando o Seller da Operation dona do Bar, tanto em `ESTABLISHMENT` quanto em `EVENT`. (R-053, R-054, R-055, R-056)
- `CASHIER` pode iniciar o fluxo presencial e `MOUNTER` atua depois do pagamento, mas os estados desses fluxos não pertencem ao modelo Operation/Bar. (R-057, R-058, R-085, R-092)

### Ticketing futuro

- Ticketing só pode compor `EVENT`; `ESTABLISHMENT` permanece uma Operation apenas com Bars. (R-020, R-071, R-072)
- A presença ou ausência de Ticketing não pode controlar o acesso ao catálogo nem o consumo de um Bar. (R-054, R-070)

## 7. Explicitly rejected legacy behavior

- Não criar nem preservar `Store` como agregado ou como sinônimo de Operation; seus aspectos de recebimento são Seller em payment. (R-011, R-022)
- Não mapear `Shop` como `Operation + Bar` e não fazer “criar Shop” criar uma Operation; `Shop` corresponde somente a Bar. (R-010, R-021)
- Não permitir `EVENT` solto, ligado apenas a `AccessUser` e sem Partner. (R-012, R-115)
- Não reproduzir o limite legado de um único Seller PF por Partner. (R-005, R-111)
- Não introduzir gate de expediente ou estado geral aberto/fechado no v1. (R-023)
- Não introduzir `requiresValidTicket` nem qualquer validação de Ticket como pré-condição do consumo em Bar. (R-070)
- Não condicionar comportamento a `partyId`, `shopId`, `ownerId`, access codes ou CPFs hardcoded. (R-024, R-100)
- Não reproduzir a estrutura legada `party_shop` como requisito de armazenamento; somente o fato de negócio “EVENT anexa Bar” permanece. (R-073)
- Não manter dois modelos de Worker, um por festa e outro por loja, nem promover a ausência legada de validação de expiração a comportamento alvo. (R-082, R-117)
- Não preservar a falta legada de autorização por role como regra; no alvo, a role autoriza a tela e o fluxo correspondente. (R-081, R-117)

## 8. Future constraints the model must preserve

- Deve ser possível adicionar `EVENT` como Operation do Partner sem alterar a identidade, a unicidade de nome ou a relação Partner → Operations criada nesta fatia. (R-012, R-020, R-110, R-115)
- Um futuro `EVENT` deve aceitar somente Ticketing, somente Bars ou ambos, mantendo cardinalidade total de 0 a N Bars. (R-020, R-072, R-112)
- Um futuro `EVENT` deve poder possuir Bars e anexar Bars de Operations de qualquer Partner sem copiar catálogo, trocar Seller ou substituir roster. (R-112, R-116, R-117)
- A separação entre Seller do ingresso e Seller do consumo deve sobreviver ao anexo: Ticket usa o Seller da `EVENT`; Ficha usa o Seller da Operation dona do Bar. (R-111, R-116)
- Ticketing futuro pode ter política `requiresInvite`, mas essa política permanece em Ticketing, convite não vira Ticket e a regra não contamina Operation/Bar em geral. (R-114)
- `DOORMAN` deve continuar disponível como role do roster da Operation para o futuro check-in, enquanto Promoter permanece fora do conceito de Worker. (R-081, R-083, R-085)
- `ESTABLISHMENT` deve continuar sem Ticketing, e nenhuma evolução de `EVENT` pode criar dependência de Ticket para consumo em Bar. (R-070, R-071, R-072)

## 9. Rule index

| Regra | Uso neste packet |
|---|---|
| R-001 | Define Partner como o contratante correspondente ao Owner legado. (R-001) |
| R-005 | Rejeita o teto de um Seller PF por Partner. (R-005) |
| R-008 | Define a relação Partner/Seller, a seleção pela Operation e a herança pelo Bar. (R-008) |
| R-010 | Mapeia Shop para Bar e separa criação de Bar da criação de Operation. (R-010) |
| R-011 | Substitui a hierarquia legada e elimina Store como agregado. (R-011) |
| R-012 | Impede EVENT sem Partner e adia sua implementação. (R-012) |
| R-020 | Define Party como Operation `EVENT` e preserva Ticketing opcional e Bars. (R-020) |
| R-021 | Define `ESTABLISHMENT` com Bars e rejeita Shop como Operation. (R-021) |
| R-022 | Separa Store/recebimento de Operation. (R-022) |
| R-023 | Rejeita gate de aberto/fechado no v1. (R-023) |
| R-024 | Rejeita comportamento condicionado a IDs legados. (R-024) |
| R-050 | Coloca a oferta do Bar sob responsabilidade de inventory. (R-050) |
| R-051 | Mantém catálogo de Bar independente de Ticket e reutilizável por anexo. (R-051) |
| R-053 | Define Ficha pré-cobrança para `ESTABLISHMENT`. (R-053) |
| R-054 | Define Ficha pré-cobrança e sem gate de Ticket em `EVENT`. (R-054) |
| R-055 | Define leitura de Ficha como fronteira para Order/cobrança. (R-055) |
| R-056 | Unifica semanticamente a leitura de Ficha de EVENT com o fluxo de order/payment. (R-056) |
| R-057 | Inclui `CASHIER` no v1 e separa pulseira operacional de Ticket. (R-057) |
| R-058 | Inclui venda presencial iniciada por `CASHIER` no contrato com order. (R-058) |
| R-059 | Liga a cobrança à existência de Seller resolvível. (R-059) |
| R-070 | Proíbe exigir Ticket para consumo em Bar. (R-070) |
| R-071 | Define `ESTABLISHMENT` com 1..N Bars e sem Ticketing. (R-071) |
| R-072 | Preserva as combinações futuras de Ticketing e Bar em `EVENT`. (R-072) |
| R-073 | Preserva o anexo EVENT → Bar e rejeita a estrutura legada. (R-073) |
| R-080 | Escopa sessão e roster do Worker à Operation. (R-080) |
| R-081 | Fecha o conjunto de roles operacionais. (R-081) |
| R-082 | Unifica Workers de loja e festa e rejeita promover a falha de expiração. (R-082) |
| R-083 | Separa Promoter de Worker para Ticketing futuro. (R-083) |
| R-084 | Separa Partner de Worker e delega autenticação a auth. (R-084) |
| R-085 | Mapeia roles aos fluxos de Operation, Bar e Ticketing. (R-085) |
| R-090 | Delimita identidade, credenciais e JWT como responsabilidade de auth. (R-090) |
| R-091 | Delimita Seller e detalhes financeiros como responsabilidade de payment. (R-091) |
| R-092 | Delimita Ficha, Order, caixa, saga e montagem como responsabilidade de order. (R-092) |
| R-093 | Delimita SKU, preço, estoque e disponibilidade como responsabilidade de inventory. (R-093) |
| R-100 | Rejeita hardcodes legados de identidade e configuração. (R-100) |
| R-110 | Define Partner 1:N Operations, unicidade de nome e coexistência de kinds. (R-110) |
| R-111 | Define Partner 1:N Sellers, seleção por Operation e roteamento por dono do Bar. (R-111) |
| R-112 | Define `EVENT` com 0..N Bars próprios ou anexados. (R-112) |
| R-113 | Exige Seller para ativação operacional do Bar. (R-113) |
| R-114 | Reserva `requiresInvite` ao Ticketing futuro. (R-114) |
| R-115 | Exige Partner para toda Operation. (R-115) |
| R-116 | Define anexo cross-Operation/cross-Partner sem transferência de responsabilidades. (R-116) |
| R-117 | Define Worker por Operation, role como autorização e roster do dono do Bar. (R-117) |
