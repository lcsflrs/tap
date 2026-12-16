# Catálogo de regras — `partner`

Status: validado

> Preenchido pela skill `partner-business-rules`. **Status `validado`:** briefing para o agente de implementação. Esta fase **não** cria `repos/partner`, proto, Prisma nem ADR.

## Como ler

Cada regra é `R-XXX`. Na validação, preencher **Decisão** (`fica` / `não fica` / `depois`).

Vocabulário e formato: `.cursor/skills/partner-business-rules/reference.md`.

**Já decidido (não reabrir):** Ficha ≠ Order; gerar ficha não cobra; Order de ficha nasce na leitura; ingresso já nasce como Order; sem serviços `store`/`party`/`wallet`/`ficha`; catálogo de consumo = `inventory`; lote ≠ SKU; v1 de implementação = fatia Bar + Operation (Ticketing é a seguinte, mas está inventariada aqui).

### Decisões humanas — rodada 1 (2026-08-18)

| Tema | Decisão |
|------|---------|
| Owner = Partner | Sim. 1 Partner → N Operations |
| Shop = Operation ESTABLISHMENT + Bar | **Não.** Shop legado = centralizador de **catálogo + workers** → agrega como **Bar** |
| Toda Operation exige Partner | **Sim** (recebimento = conta IOPay do Partner/Seller) |
| Ingresso exige convite | **Flag por Operation** (`requiresInvite`) |
| Capacidade do lote | **B** — reserva na saga; Ticketing é participante (como `inventory`) |
| Doorman | **Role** de worker (autoriza ver/fazer o fluxo de porta) |
| Autorizar entrada | **Só quem já tem Ticket pago** (porta ≠ vender ingresso) |
| Cortesia vs lote | **Opcional** no cadastro da cortesia (consome vaga ou não) |
| CASHIER no v1 Bar | **Sim** |
| Seller para ligar Bar | **Obrigatório** |
| Nome da Operation | **Único por Partner** |
| Combinações EVENT | Só Ticketing, só Bar, os dois, **e 0..N Bars** (interno, externo, carrinho…) |

Conjunto fechado na rodada 3 (D3). Nenhuma pergunta aberta.

### Decisões humanas — rodada 2–3 (2026-08-21 / 22)

| Tema | Decisão |
|------|---------|
| Seller | **A3** — Partner tem a lista de Sellers; cada Operation escolhe um; Bar **herda** o Seller da Operation dona |
| Festa × Bar | Bar pertence a **uma** Operation (e portanto a um Partner). Uma EVENT pode **anexar** Bars de **outra** Operation, **inclusive de outro Partner** |
| `requiresValidTicket` | **Não fica** no v1 (legado já era sem gate; flag removida) |
| Roster | **E2** — Worker pertence à **Operation**; roles só autorizam telas |
| Ingresso no evento (gerente) | **D3** — os dois: registrar Ticket já pago **e** gerar PIX IOPay. Doorman **não** vende (R-038/R-039) |

### Mapeamento legado → alvo (após rodada 2)

| Legado | Vocabulário alvo | Observação |
|--------|------------------|------------|
| `Owner` | **Partner** | Contratante. 1:N Operations, 1:N Sellers |
| `Store` | **não é agregado** | Virou Seller na lista do Partner; Operation escolhe um |
| `Shop` | **Bar** | Catálogo (inventory). Roster vive na **Operation dona**, não no Bar |
| `Party` | **Operation** `EVENT` | Festa. Sempre de um Partner. Pode anexar Bars alheios |
| Loja permanente | **Operation** `ESTABLISHMENT` | Estabelecimento; 1..N Bars |
| `ingress_batch` | lote de **Ticketing** | Preço + capacidade (reserva na saga) |
| `ingress` | **Ticket** (+ **Order** na compra) | Pulseira no check-in |
| `Invite` / `Promoter` | **Ticketing** | Convite ≠ ingresso; `requiresInvite` é flag |
| Mongo Token / Order `waiting_payment` | **Ficha** (`order`) | QR antes da cobrança |
| `read-qrcode` / `purchase-order` | **Order** (`order`) | Leitura cobra no Seller da Operation do Bar |
| `product` + `shop_products` / `party_stock` | **inventory** | Oferta **do Bar** |
| `worker` / `shop_worker` | roster da **Operation** | Um modelo; role = tela |
| `AccessUser` / Google | **auth** | Identidade |

---

## 1. Partner / onboarding

### R-001 — Partner é o Owner (pessoa física contratante)
- **Fonte:** `tap-api/src/modules/store/repository/store/models/owner.model.ts` — CPF (`document`), nome, telefone, email, endereço, `birthdate`, `is_active`, `access_user_id`
- **Ator:** time de sales / `tap-sales`
- **Quando:** `POST /sales/create-owner`
- **Se:** CPF ainda não existe como Owner
- **Então:** persiste o contratante; emite `OWNER_REGISTERED`
- **Agregado alvo:** Partner
- **Sugestão:** fica
- **Decisão:** fica
- **Pergunta:** —

### R-002 — CPF do Partner é único
- **Fonte:** `tap-api/src/modules/sales/usecase/create-owner/create-owner.usecase.ts` — `findOne({ document })` → `AlreadyExistsError("Owner", …)`
- **Ator:** sales
- **Quando:** criar Partner
- **Se:** já existe Owner com o mesmo CPF
- **Então:** aborta
- **Agregado alvo:** Partner
- **Sugestão:** fica
- **Decisão:** fica
- **Pergunta:** —

### R-003 — Login do Partner nasce no onboarding (senha = CPF)
- **Fonte:** mesmo usecase — se não há AccessUser pelo email, cria com `password: input.document`, `isFirstAccess: true`; se o email já existe, **reusa** o AccessUser
- **Ator:** sales
- **Quando:** create-owner
- **Se:** email sem AccessUser → cria; email com AccessUser → liga o Owner a ele
- **Então:** Partner fica autenticável por email/senha
- **Agregado alvo:** auth (credencial) + Partner (vínculo)
- **Sugestão:** fica o vínculo; a senha=CPF e o AccessUser em si são **auth** (depois: owner sign-in)
- **Decisão:** fica (vínculo); credencial = auth
- **Pergunta:** —

### R-004 — Owner inativo não recebe Store
- **Fonte:** `tap-api/src/domain/store/entities/owner.entity.ts` `addStore` — `"Owner is not active."`
- **Ator:** sales
- **Quando:** create-store PF/PJ
- **Se:** `is_active === false`
- **Então:** domínio recusa
- **Agregado alvo:** Partner
- **Sugestão:** fica
- **Decisão:** fica
- **Pergunta:** —

### R-005 — No máximo uma unidade PF por Partner
- **Fonte:** `owner.entity.ts` `addStore` — `"Owner already has a PF store."` (`Store.isPF()` = sem CNPJ)
- **Ator:** sales
- **Quando:** `POST /sales/create-store-pf`
- **Se:** Owner já tem Store sem `business_document`
- **Então:** recusa
- **Agregado alvo:** Partner
- **Sugestão:** dúvida (legado limitava 1 Store PF; produto novo permite N Sellers)
- **Decisão:** **não fica** — Partner pode ter mais de um Seller (ex.: CNPJ do bar e CNPJ da festa)
- **Pergunta:** —

### R-006 — CNPJ único na unidade PJ
- **Fonte:** `create-store-pj.usecase.ts` — `findOne({ businessDocument })` → erro; domínio também recusa o mesmo CNPJ no mesmo Owner
- **Ator:** sales
- **Quando:** `POST /sales/create-store-pj`
- **Se:** CNPJ já existe (global) **ou** Owner já tem essa Store PJ
- **Então:** recusa
- **Agregado alvo:** Partner
- **Sugestão:** fica (unicidade fiscal **por Seller**, não “só um CNPJ no Partner”)
- **Decisão:** fica (CNPJ único **global** entre Sellers; Partner pode ter vários CNPJs distintos)
- **Pergunta:** —

### R-007 — PF vs PJ é all-or-nothing no domínio
- **Fonte:** `tap-api/src/domain/store/entities/store.entity.ts` `validate()` / `isPF()` / `isPJ()` — se qualquer campo de negócio (CNPJ, website, openDate, address, businessName) aparece, exige o bloco PJ completo. Nome 2–120 chars. Campos mínimos da API: `name`, `mcc`, `statementDescriptor`, `ownerDocument` (+ bloco PJ)
- **Ator:** sales
- **Quando:** criar unidade comercial
- **Se:** Owner existe (CPF)
- **Então:** persiste Store PF (sem CNPJ) ou PJ (com CNPJ + endereço comercial)
- **Agregado alvo:** Partner (cadastro fiscal do **Seller**) — **não** é a Operation
- **Sugestão:** fica o fato PF/PJ no Seller; `mcc` / `statementDescriptor` são do adapter de pagamento
- **Decisão:** fica (no Seller, não num agregado Store)
- **Pergunta:** —

### R-008 — Seller IOPay vive na Store, não no Partner
- **Fonte:** `store.model.ts` `io_seller_id` + `taxpayer_id`; `create-store-payment-gateway.usecase.ts` — PF → `createSellerPF`, PJ → `createSellerPJ`; `create-store-pf.service.ts` / `create-store-pj.service.ts` — se a integração falha, Store **permanece** (`integrationMessage = "Integration failed"`, ainda `right(content)`)
- **Ator:** sistema, após persistir Store
- **Quando:** onboarding PF/PJ
- **Se:** Store existe
- **Então:** tenta gravar `io_seller_id` na Store; falha **não** desfaz o cadastro local
- **Agregado alvo:** payment (Seller) + referência no domínio Partner/Operation/Bar (ver pergunta A)
- **Sugestão:** fica o conceito “quem recebe tem sellerId”; criação IOPay é best-effort e **não** é `partner`
- **Decisão:** fica conceito. **A3:** lista no Partner; Operation escolhe `sellerId`; Bar herda o da Operation dona. Ligar Bar exige Seller resolvível
- **Pergunta:** —

### R-009 — Owner também ganha IOPay Customer (`io_customer_id`)
- **Fonte:** `payment-owner.listener.ts` no evento `OWNER_REGISTERED` → `createCustomer` → `updateOwner({ ioCustomerId })`. **Não** é Seller.
- **Ator:** sistema
- **Quando:** Partner criado
- **Se:** —
- **Então:** Partner tem id de *comprador* IOPay (o mesmo tipo de id do customer final)
- **Agregado alvo:** payment
- **Sugestão:** não fica no partner
- **Decisão:** não fica
- **Pergunta:** —

### R-010 — Shop legado cria um Bar, não uma Operation
- **Fonte:** `create-shop.usecase.ts` — TODO no código: **não** chama `owner.addShopToStore` / `store.addShop` (unicidade de `internalName` no domínio **não** vale neste caminho). `POST /sales/store/create-shop`
- **Ator:** sales (API; **tap-sales UI para em Store** — não cria Shop)
- **Quando:** criar ponto de venda
- **Se:** `storeId` existe
- **Então:** insert `shop(store_id, name)` — no alvo: **Bar** (catálogo + workers) sob uma Operation, não a Operation em si
- **Agregado alvo:** Bar
- **Sugestão:** fica criar Bar; Operation ESTABLISHMENT é o estabelecimento que **tem** Bars
- **Decisão:** fica (Shop → Bar). Create Shop **não** é Create Operation
- **Pergunta:** —

### R-011 — Hierarquia legado Owner → Store → Shop (1:N:N)
- **Fonte:** models `owner` / `store` / `shop`; login owner devolve `storesId` + `ioSellerId` por store (`login-owner.usecase.ts`)
- **Ator:** —
- **Quando:** —
- **Se:** —
- **Então:** no legado, Seller era por Store e Shop pendurava nela. No alvo: Partner 1:N Operations; Store some como agregado; Shop = Bar. Seller 1:N por Partner (CNPJs diferentes)
- **Agregado alvo:** Partner / Operation / Bar / Seller(payment)
- **Sugestão:** achatar Store; não achatar Shop na Operation
- **Decisão:** Store **não** é agregado. Shop **não** é Operation. Partner 1:N Operations. N Sellers permitidos. Vínculo festa↔bares = pergunta B
- **Pergunta:** —

### R-012 — Não há API de criar festa no onboarding
- **Fonte:** `sales.routes.ts` só tem create-owner / create-store-pf|pj / create-shop / set-catalog. Party nasce por migration/seed (`20230805231427-create-party.ts`), ligada a `access_user_id`
- **Ator:** —
- **Quando:** —
- **Se:** —
- **Então:** mundo EVENT e mundo ESTABLISHMENT estão desconectados no cadastro legado
- **Agregado alvo:** Operation
- **Sugestão:** v1 Bar cria ESTABLISHMENT; criar EVENT = fatia Ticketing. **Toda** Operation pertence a um Partner
- **Decisão:** fica. EVENT solto (só AccessUser) = **não fica**
- **Pergunta:** —

---

## 2. Operation

### R-020 — Festa = Operation `EVENT`
- **Fonte:** tabela `party` (`name`, `date`, `time`, `description`, `address`, `access_user_id`); `GetPartyInfo` / `GetPartyBar`; UI `tap-web` `/invite/[partyId]`, `/event/[partyId]`
- **Ator:** leitura pública (sem auth)
- **Quando:** GET `/party/info/:partyId`, GET `/party/:partyId`
- **Se:** party existe
- **Então:** expõe dados da operação; info inclui lotes **ativos**; bar inclui `stock` ativo
- **Agregado alvo:** Operation (`kind=EVENT`)
- **Sugestão:** fica (modelo); implementação da fatia EVENT = **depois** (exceto o que a saga de lote exige)
- **Decisão:** fica. Sempre de um Partner. Pode ter 0..N Bars + Ticketing opcional
- **Pergunta:** —

### R-021 — Shop legado não é a Operation ESTABLISHMENT
- **Fonte:** `shop.model.ts` (`store_id`, `name`); catálogo e `shop_worker` no shop; usuário descreveu Shop como centralizador de catálogos e de quem trabalhava nele
- **Ator:** customer / worker
- **Quando:** PDV / catálogo
- **Se:** shop existe
- **Então:** no alvo, isso é um **Bar** (oferta + roster). A Operation `ESTABLISHMENT` é o estabelecimento permanente que **possui** um ou mais Bars
- **Agregado alvo:** Bar + Operation (`ESTABLISHMENT`)
- **Sugestão:** corrigido na rodada 1
- **Decisão:** **não fica** o mapeamento antigo (Shop = Operation+Bar). Fica: Shop → Bar; loja permanente → Operation ESTABLISHMENT com 1..N Bars
- **Pergunta:** —

### R-022 — Store não é Operation
- **Fonte:** Store carrega CNPJ/endereço comercial, `io_seller_id`, contas bancárias, transferências. Shop é o PDV. Compra de ficha usa `shopId`; cobrança usa `store.ioSellerId` (`purchase-order.usecase.ts`)
- **Ator:** —
- **Quando:** —
- **Se:** —
- **Então:** Store = envelope fiscal/recebimento; Shop = onde o Tap roda
- **Agregado alvo:** Seller (payment) + referência no domínio (pergunta A)
- **Sugestão:** fica esta distinção; não criar agregado Store
- **Decisão:** fica (Store some). Seller continua existindo no adapter
- **Pergunta:** —

### R-023 — Não existe “loja aberta / fechada”
- **Fonte:** grep `isOpen` / horário de funcionamento — **ausente** em create-order, purchase-order, get-shop-catalog
- **Ator:** —
- **Quando:** gerar/ler ficha
- **Se:** —
- **Então:** nenhum gate de expediente
- **Agregado alvo:** Operation / Bar
- **Sugestão:** não fica no v1
- **Decisão:** não fica
- **Pergunta:** —

### R-024 — Hardcodes de `partyId` / `shopId` não são regra
- **Fonte:** `tap-web` `ChoosePaymentMethodModal` (`partyId !== 5` pula convite); `BuyInviteModal` (`partyId === 3` → `/payment/buy-event-ingress`); invite “Ver produtos” → `/store/products/1`; cashier GET `/party/1`; ManageBatches `/party/set-actual-batch/3`
- **Ator:** —
- **Quando:** —
- **Se:** id específico
- **Então:** comportamento muda por ID, não por config
- **Agregado alvo:** fora
- **Sugestão:** não fica. O *fato* “convite pode ser exigido” vira flag — R-035 / R-114
- **Decisão:** não fica (hardcodes)
- **Pergunta:** —

---

## 3. Ticketing

> Inventariado agora por causa da composição. Sugestão majoritária = **depois** (fatia seguinte), salvo o que trava o modelo.

### R-030 — Lote é a unidade de preço (e, no schema, de capacidade)
- **Fonte:** `20230805232235-create-ingress-batch.ts` — `name`, `description`, `quantity`, `quantity_sold`, `price_in_cents`, `party_id`, `is_active` (default false)
- **Ator:** —
- **Quando:** —
- **Se:** Ticketing ligado na Operation EVENT
- **Então:** lote existe só no contexto da festa
- **Agregado alvo:** Ticketing
- **Sugestão:** fica (modelo); fatia = depois
- **Decisão:** —
- **Pergunta:** —

### R-031 — Há no máximo um lote ativo (ou zero)
- **Fonte:** `SetActualBatch/controller.ts` — desativa todos da party, depois ativa `actualBatchId` se truthy. UI `ManageBatchesModal` escolhe um. Sem lote ativo, UI mostra **ESGOTADO** (`event/[partyId]/page.tsx`, `invite/[partyId]/page.tsx`)
- **Ator:** manager
- **Quando:** POST `/party/set-actual-batch/:partyId`
- **Se:** party existe
- **Então:** zero ou um `is_active=true`
- **Agregado alvo:** Ticketing
- **Sugestão:** fica
- **Decisão:** —
- **Pergunta:** Zero lote ativo = esgotado de verdade, ou só “venda pausada”?

### R-032 — Capacidade `quantity` / `quantity_sold` não é aplicada
- **Fonte:** grep em `tap-api`: `quantitySold` só em schema/seed/model. `buy-ingress.usecase.ts` cobra e cria ingresso **sem** checar nem incrementar quantidade
- **Ator:** customer
- **Quando:** compra
- **Se:** lote ativo
- **Então:** superlotação é possível no legado
- **Agregado alvo:** Ticketing (+ saga `order`; Ticketing **participa** da reserva)
- **Sugestão:** dúvida no legado (não enforced)
- **Decisão:** **fica no produto** (não o bug legado): reservar vaga do lote na saga. Ticketing = participante, como `inventory` no drink
- **Pergunta:** —

### R-033 — Preço da compra = `price_in_cents` do lote ativo
- **Fonte:** `buy-ingress.usecase.ts` (`amount: ingressBatch.priceInCents`); PIX ingresso usa o lote ativo da party
- **Ator:** customer
- **Quando:** BuyIngress / PIX
- **Se:** batch `isActive` e id confere
- **Então:** cobra esse valor; **não** há preço avulso no ingresso (exceto authorize-entry, R-040)
- **Agregado alvo:** Ticketing
- **Sugestão:** fica
- **Decisão:** —
- **Pergunta:** —

### R-034 — No máximo um ingresso pago por customer por festa
- **Fonte:** `buy-ingress.usecase.ts` (`Ingress already bought`); `_old/buyIngress`, `CreteFreeIngress`, `authorizeEntry` — todos recusam se já há ingress `ingressStatusId: 2` (paid). Seed `12-ingress-status.ts`: pending=1, paid=2, canceled=3. Fluxos observados gravam **paid direto** (pending não visto nos controllers lidos)
- **Ator:** customer / manager
- **Quando:** obter ingresso
- **Se:** já tem paid naquela party
- **Então:** erro
- **Agregado alvo:** Ticketing
- **Sugestão:** fica
- **Decisão:** —
- **Pergunta:** —

### R-035 — Convite autoriza a *compra*; não é ingresso
- **Fonte:** `Promoter/createInvite/controller.ts` — promoter da party, CPF não blacklist, CPF ainda não convidado → grava invite (`document`+`name`), **sem** criar ingress. `google-sign-in.usecase.ts` preenche `wasInvitedToPartiesIds` por match de **document**. UI invite: `status===ready` + `wasInvitedToPartiesIds.includes(partyId)` senão toast. API **nova** `POST /payment/buy-ingress` **não** checa invite. API **antiga** (rota comentada) **checa**. PIX novo também **não** checa
- **Ator:** promoter cria; customer usa
- **Quando:** create-invite / abrir fluxo de compra
- **Se:** caller é promoter da Operation
- **Então:** pré-lista por CPF
- **Agregado alvo:** Ticketing
- **Sugestão:** dúvida (exige convite sempre / nunca / flag)
- **Decisão:** **flag por Operation** (`requiresInvite`). Convite continua ≠ ingresso grátis
- **Pergunta:** —

### R-036 — Promoter é customer associado à festa
- **Fonte:** `CreatePromoter/controller.ts` — unique `(customerId, partyId)`; `getInvitesData` métricas. Bonus +500¢ e cortesia aos 5 só no `_old/buyIngress` (rota **comentada**)
- **Ator:** ops / promoter
- **Quando:** POST `/party/associate-promoter`
- **Se:** ainda não é promoter dessa party
- **Então:** pode criar invites
- **Agregado alvo:** Ticketing (roster de divulgação — **não** é worker do Bar)
- **Sugestão:** depois
- **Decisão:** —
- **Pergunta:** —

### R-037 — Cortesia: ingresso paid sem lote, method 5
- **Fonte:** `CreteFreeIngress/controller.ts` POST `/party/create-free-ingress/:partyId` `{ userId }` — status 2, `paymentMethodId: 5`, **sem** `ingress_batch_id`. Check de “já comprou” **não filtra partyId** (só `customerId`+status 2) — bug possível
- **Ator:** ops (controller sem auth observada)
- **Quando:** concessão manual
- **Se:** user existe; ainda sem ingress paid (filtro frouxo)
- **Então:** Ticket cortesia
- **Agregado alvo:** Ticketing
- **Sugestão:** fica o conceito; fatia depois
- **Decisão:** fica. Consumir vaga do lote = **opcional** no momento de cadastrar a cortesia
- **Pergunta:** —

### R-038 — Autorizar entrada cria ingresso on-site
- **Fonte:** `_old/authorizeEntry/controller.ts` POST `/party/management/authorize-entry/:partyId`; UI `AuthorizeEntriesModal` — CPF + `valueInCents` (pode 0). Check “not invited” **comentado**. Cria ingress paid method Pix(4) + valor informado; liga invite se achar
- **Ator:** manager
- **Quando:** porta / venda presencial de ingresso
- **Se:** user com document; sem ingress paid na party
- **Então:** no legado cria Ticket paid na porta (às vezes sem gateway)
- **Agregado alvo:** Ticketing
- **Sugestão:** depois; dúvida se é registro já-pago
- **Decisão:** **não fica** na porta (Doorman). Emissão no evento é do **gerente** — R-040
- **Pergunta:** —

### R-039 — Pulseira é credencial de porta, única por ingresso
- **Fonte:** `SearchDocumentData` + `FillPendentData`; UI `admin/worker/doorman`. Exige user por CPF + **ingresso na party** + ainda sem `bracelet_number`. Pendent `bracelet` (+ `birthdate` no user se faltar). Checks de invite **comentados**. Erro se já tem pulseira
- **Ator:** worker com **role Doorman**
- **Quando:** check-in
- **Se:** tem Ticket **pago**, sem pulseira
- **Então:** grava `ingress.bracelet_number`
- **Agregado alvo:** Ticketing
- **Sugestão:** fica (modelo); fatia depois
- **Decisão:** fica. Doorman = role. Porta ≠ vender ingresso
- **Pergunta:** —

### R-040 — Gerente emite ingresso no evento (registro já-pago **e** PIX gateway)
- **Fonte:** App convidado: `POST /payment/ingress-pix-transactions` (PIX IOPay real). Painel gerente: `IngressViaPixModal` → `POST /payment/buy-ingress-pix` grava paid **sem** IOPay. Decisão humana **D3**
- **Ator:** manager (role MANAGER da Operation EVENT) — **não** Doorman
- **Quando:** emissão no evento, além do app do convidado
- **Se:** customer identificável (CPF); ainda sem Ticket pago nessa Operation; Ticketing ACTIVE; lote ativo se a emissão consome vaga
- **Então:** dois fluxos válidos: (1) **registrar** Ticket já pago fora (maquininha / PIX da casa), sem gateway; (2) **gerar PIX IOPay** (mesmo fato do app: Order + reserva de lote na saga). Cobrança do path 2 = `payment`. Porta continua só check-in (R-039)
- **Agregado alvo:** Ticketing + Order + payment
- **Sugestão:** fica
- **Decisão:** **fica (D3)**
- **Pergunta:** —

### R-041 — Compra cartão nova (rota ativa) não exige convite nem bonus
- **Fonte:** `payment.routes.ts` → `BuyIngressUsecase` — wallet + default card + `ioCustomerId` + lote ativo + sem ingress na party. Sem Invite. Sem `quantity_sold`
- **Ator:** customer autenticado
- **Quando:** POST `/payment/buy-ingress/:partyId`
- **Se:** pré-condições acima
- **Então:** cobra cartão; cria Ticket paid method 2. **Order de ingresso nasce aqui** (já decidido)
- **Agregado alvo:** Order + Ticketing + payment
- **Sugestão:** fica o fato “compra = Order”; o gate de convite = R-035
- **Decisão:** fica
- **Pergunta:** —

---

## 4. Bar

### R-050 — Catálogo do Bar da loja = produtos ativos do Shop
- **Fonte:** `get-shop-catalog.usecase.ts` — filtra `shop_products.is_active`; preço em `price_in_cents` no vínculo. Master `product` **global** (sem FK de shop/party): nome, dosage, container, productType
- **Ator:** customer / worker
- **Quando:** GET catálogo
- **Se:** shop existe
- **Então:** lista oferta da Operation
- **Agregado alvo:** inventory (SKU + preço/ativo da oferta). Bar só declara que a Operation tem consumo
- **Sugestão:** fica a oferta por Operation; persistência = inventory
- **Decisão:** —
- **Pergunta:** —

### R-051 — Catálogo do Bar da festa = `party_stock` ativo
- **Fonte:** `GetPartyBar/getPartyController.ts`; `Products/UpdateProducts` liga/desliga `isActive` por `productsAvailableId`. Preço no stock da festa (campo `price`), **não** no shop
- **Ator:** customer / manager
- **Quando:** GET `/party/:partyId` / POST products-associated
- **Se:** party existe
- **Então:** festa tem oferta de consumo **independente** do ingresso
- **Agregado alvo:** inventory + Bar
- **Sugestão:** fica (mesmo fato que R-050, outro ID de Operation)
- **Decisão:** —
- **Pergunta:** Uma Operation EVENT usa o mesmo catálogo inventory da ESTABLISHMENT ligada via `party_shop`, ou tem oferta própria?

### R-052 — Owner/sales pode associar SKUs ao Shop (só ADD)
- **Fonte:** `set-shop-catalog.usecase.ts` + `store.repository.setShopCatalog`; `POST /sales/store/shop/set-catalog`. Toggle depois: `modify-products-available.usecase.ts`
- **Ator:** sales / manager
- **Quando:** onboarding / operação
- **Se:** shop existe; productIds existem
- **Então:** cria vínculos; não observado update de preço neste path (só set inicial)
- **Agregado alvo:** inventory
- **Sugestão:** não fica no partner (só “Bar ligado ⇒ tem oferta”)
- **Decisão:** —
- **Pergunta:** —

### R-053 — Gerar ficha da loja não cobra
- **Fonte:** `create-order.usecase.ts` POST `/customer/create-order` — snapshot de itens + `shopId` + `waiting_payment`; QR = `orderId`. Checa saldo **só se** wallet default = balance. **Não** checa ingresso, pulseira, shop-open, nem chama IOPay
- **Ator:** customer (`status===ready` só na UI)
- **Quando:** “gerar ficha”
- **Se:** itens não vazios; customer + wallet
- **Então:** Ficha existe; cobrança ainda não
- **Agregado alvo:** Ficha (`order`)
- **Sugestão:** fica (já decidido); partner não implementa
- **Decisão:** —
- **Pergunta:** —

### R-054 — Gerar ficha da festa não cobra e não exige Ticket
- **Fonte:** `customer/_old/PaymentToken/CreateToken/controller.ts` POST `/payment-token/create` — user + `ioCustomerId` + default card + produtos ativos no `party_stock`. Cria Mongo Token `waiting_payment`; QR = JWT `{paymentTokenId,userId,partyId}`. **Zero** consulta a ingress/bracelet
- **Ator:** customer
- **Quando:** fluxo shopping da festa
- **Se:** card + party + produtos ativos
- **Então:** Ficha; `requiresValidTicket` efetivo = false
- **Agregado alvo:** Ficha (`order`) + Bar
- **Sugestão:** fica o observado; se o produto novo quiser o contrário, é decisão (R-070)
- **Decisão:** —
- **Pergunta:** —

### R-055 — Ler QR da loja cobra e cria venda
- **Fonte:** `purchase-order.usecase.ts` POST `/payment/purchase-order` + `workerGuard` — worker do **mesmo shop** da ficha; order `waiting_payment`; store **precisa** `ioSellerId`; cobra card ou balance; grava `store_sales`. Papel do worker **não** é checado (só JWT ativo)
- **Ator:** worker do Bar (UI: READER/atendente)
- **Quando:** scan do QR
- **Então:** Ficha vira Order pago (já decidido: Order nasce na leitura)
- **Agregado alvo:** Order + payment
- **Sugestão:** não fica no partner
- **Decisão:** —
- **Pergunta:** —

### R-056 — Ler QR da festa cobra no PaymentToken
- **Fonte:** `payment/_old/getPurchase/controller.ts` POST `/payment/read-qrcode` — JWT de worker da **party** (authenticateJwt: id+type+partyId; **não** filtra type). Recusa se já `paid`. Cobra cartão IOPay. Token vira a venda (não há `store_sales`)
- **Ator:** worker da festa (UI: reader)
- **Quando:** scan
- **Então:** mesmo fato de R-055, outro storage
- **Agregado alvo:** Order + payment
- **Sugestão:** unificar no `order` (não partner)
- **Decisão:** —
- **Pergunta:** —

### R-057 — Caixa da festa: pulseira como ID, sem validar Ticket, sem gateway
- **Fonte:** `CreateCashierToken/controller.ts` POST `/payment-token/cashier-create` — produtos + `partyId` + `braceletNumber` + `paymentMethod`. Não valida pulseira contra ingress. UI `CashierBraceletNumberModal`. Login admin **não** roteia `cashier` (`admin/page.tsx` só mounter|reader|manager) mas a página existe
- **Ator:** cashier (UI)
- **Quando:** venda presencial de consumo
- **Se:** party + produtos não vazios
- **Então:** grava token cashier (Mongo)
- **Agregado alvo:** Ficha / Order (`order`)
- **Sugestão:** dúvida (entra no v1 Bar?)
- **Decisão:** **fica** o papel CASHIER no v1. Pulseira no caixa da festa é ID operacional; **não** exige Ticket (`requiresValidTicket` removida)
- **Pergunta:** —

### R-058 — Caixa da loja: `sell-ticket`, pulseira opcional, sem IOPay
- **Fonte:** `sell-product-ticket.usecase.ts` POST `/payment/sell-ticket` — **sem** `workerGuard` na rota. `braceletNumber` no DTO. Persiste via `storeSalesRepository.sellProductTicket` (não é `purchase-order`)
- **Ator:** worker CASHIER (UI tap-store)
- **Quando:** PDV presencial
- **Se:** shopId + products
- **Então:** venda registrada sem leitura de QR de customer
- **Agregado alvo:** Order (`order`)
- **Sugestão:** depois / dúvida se v1 Bar inclui caixa presencial
- **Decisão:** **fica** no v1 (CASHIER)
- **Pergunta:** —

### R-059 — Cobrança da ficha lida exige Seller na Store
- **Fonte:** `purchase-order.usecase.ts` — `if (!store.ioSellerId) return left("Store has no ioSellerId")` (há TODO de ter removido a trava para um caso pontual e recolocado)
- **Ator:** worker
- **Quando:** leitura
- **Se:** Store sem seller
- **Então:** não cobra
- **Agregado alvo:** payment
- **Sugestão:** não fica no partner; implica R-113
- **Decisão:** não fica no partner (cobrança = payment). Regra de negócio “Bar exige Seller” = R-113
- **Pergunta:** —

---

## 5. Composição Ticketing + Bar

### R-070 — Legado: consumo na festa não exige Ticket
- **Fonte:** R-054 + R-057; nenhum símbolo `requiresValidTicket` no tap-api. UI invite: sem `hasIngress` → comprar ingresso; com `hasIngress` → “Ver produtos” (hardcoded shop `1`). Create-order / PaymentToken **não** validam ingress
- **Ator:** customer / cashier
- **Quando:** gerar ficha / ver catálogo
- **Se:** —
- **Então:** legado = consumo **sem** exigir Ticket. Não há símbolo `requiresValidTicket` no tap-api
- **Agregado alvo:** fora (política não adotada)
- **Sugestão:** dúvida
- **Decisão:** **não fica** no produto. Sem flag. Consumo não exige Ticket (como o legado)
- **Pergunta:** —

### R-071 — Loja = só Bar (sem Ticketing)
- **Fonte:** shop não tem `ingress_batch`, invite, promoter, pulseira de porta, doorman. Bracelet no `sell-ticket` é identificador de conta, não check-in
- **Ator:** —
- **Quando:** —
- **Se:** Operation ESTABLISHMENT
- **Então:** combinação “só Bar(s)” — válida. ESTABLISHMENT tem 1..N Bars, sem Ticketing
- **Agregado alvo:** Operation
- **Sugestão:** fica
- **Decisão:** fica (ajustado: 1..N Bars, não um Bar único colado na Operation)
- **Pergunta:** —

### R-072 — Festa no legado = Ticketing + Bar ao mesmo tempo
- **Fonte:** mesma `party` expõe lotes (`GetPartyInfo`) e stock (`GetPartyBar`); workers de bar na mesma party; pulseira no ingresso
- **Ator:** —
- **Quando:** —
- **Se:** Operation EVENT
- **Então:** legado amarra os dois na mesma party. **Produto:** EVENT pode ser só Ticketing, só Bar, os dois, e **0..N Bars** (área interna/externa/carrinho)
- **Agregado alvo:** Operation
- **Sugestão:** fica as combinações do vocabulário + N Bars
- **Decisão:** fica (as três combinações + N Bars)
- **Pergunta:** —

### R-073 — `party_shop` liga festa a shop no schema; uso runtime fraco
- **Fonte:** migration `20240805174532-create-party-shop.ts` (`party_id`, `shop_id`, `is_active`). `store_sales.party_shop_id` nullable. Nenhum usecase de create-order/buy-ingress lido consulta `party_shop`. Invite “Ver produtos” hardcoda shop `1`
- **Ator:** —
- **Quando:** —
- **Se:** —
- **Então:** o legado *tentou* ligar festa a shop. No alvo: EVENT **anexa** Bars de outras Operations (mesmo Partner ou outro)
- **Agregado alvo:** Operation / Bar
- **Sugestão:** o fato fica; a tabela `party_shop` em si não
- **Decisão:** fica o fato (anexo). `party_shop` como tabela legado = não fica
- **Pergunta:** —

### R-110 — Partner 1:N Operations; nome único por Partner
- **Fonte:** decisão humana rodada 1 (não há create-party no sales; shop.name no legado). Nome único pedido explicitamente
- **Ator:** Partner
- **Quando:** criar Operation
- **Se:** nome já usado por outra Operation do mesmo Partner
- **Então:** recusa. Kinds `EVENT` | `ESTABLISHMENT` no mesmo Partner ao mesmo tempo são permitidos
- **Agregado alvo:** Operation
- **Sugestão:** fica
- **Decisão:** fica
- **Pergunta:** —

### R-111 — Partner 1:N Sellers (CNPJs/PF distintos)
- **Fonte:** decisão humana: mesmo Owner pode ter CNPJ do bar e CNPJ da festa. Legado: Seller na Store, 1 Store PF máx. — **não** replica o teto de 1 PF
- **Ator:** Partner / sales
- **Quando:** cadastrar recebimento IOPay
- **Se:** documento fiscal único global (R-006)
- **Então:** Partner lista Sellers; cada Operation escolhe um (`sellerId`). Bar **herda** o Seller da Operation à qual pertence. Cobrança de ingresso → Seller da EVENT; cobrança de ficha → Seller da Operation dona daquele Bar (pode ser outro Partner)
- **Agregado alvo:** payment (Seller) + Partner (posse) + Operation (escolha)
- **Sugestão:** fica
- **Decisão:** fica (**A3**)
- **Pergunta:** —

### R-112 — Operation EVENT tem 0..N Bars
- **Fonte:** decisão humana (bar interno, externo, carrinho de picolé). Legado `party_shop` + `party_stock` único por festa
- **Ator:** Partner
- **Quando:** ligar consumo na festa
- **Se:** Operation EVENT existe
- **Então:** EVENT pode ter Bars **próprios** e/ou **anexar** Bars de outras Operations (outro Partner permitido). Catálogo é do Bar. Roster é da Operation **dona** do Bar (E2)
- **Agregado alvo:** Bar
- **Sugestão:** fica
- **Decisão:** fica
- **Pergunta:** —

### R-113 — Seller obrigatório para ligar Bar
- **Fonte:** decisão humana + `purchase-order` exige `ioSellerId`
- **Ator:** Partner
- **Quando:** ativar Bar
- **Se:** a Operation dona do Bar não tem `sellerId`
- **Então:** não liga / não opera cobrança de ficha naquele Bar
- **Agregado alvo:** Bar + Operation + payment
- **Sugestão:** fica
- **Decisão:** fica (Seller vem da Operation dona, A3)
- **Pergunta:** —

### R-114 — Ticketing.requiresInvite é flag
- **Fonte:** decisão humana; legado UI exige convite, API nova não
- **Ator:** Partner / manager
- **Quando:** configurar Ticketing da Operation
- **Se:** `requiresInvite=true` → só CPF na pré-lista compra; `false` → compra aberta (ainda 1 Ticket por customer)
- **Então:** convite nunca é ingresso
- **Agregado alvo:** Ticketing
- **Sugestão:** fica
- **Decisão:** fica
- **Pergunta:** —

### R-115 — Toda Operation pertence a um Partner
- **Fonte:** decisão humana (IOPay / recebimento)
- **Ator:** sistema
- **Quando:** criar Operation
- **Se:** sem Partner
- **Então:** recusa. EVENT solto com AccessUser = **não fica**
- **Agregado alvo:** Operation
- **Sugestão:** fica
- **Decisão:** fica
- **Pergunta:** —

### R-116 — EVENT pode anexar Bar de outra Operation / outro Partner
- **Fonte:** decisão humana rodada 2. Legado `party_shop` só ligava party↔shop no mesmo banco, sem conceito de outro owner
- **Ator:** Partner da festa
- **Quando:** montar consumo da EVENT
- **Se:** o Bar já existe numa Operation (qualquer Partner)
- **Então:** a festa **referencia** o Bar; não copia catálogo. Ingresso cobra no Seller da EVENT; ficha cobra no Seller da Operation **dona** do Bar. Workers do consumo são da Operation dona (E2)
- **Agregado alvo:** Operation (vínculo) + Bar
- **Sugestão:** fica
- **Decisão:** fica
- **Pergunta:** —

### R-117 — Worker pertence à Operation; role autoriza tela
- **Fonte:** decisão humana E2. Legado: worker.partyId **ou** shop_worker.shopId (dois sistemas)
- **Ator:** manager da Operation
- **Quando:** login operacional
- **Se:** accessCode/JWT daquela Operation + `active`
- **Então:** um worker vê os Bars **dessa** Operation (roles READER/MOUNTER/CASHIER/MANAGER/DOORMAN só restringem tela). Bar anexado à festa de outro Partner continua atendido pelos workers **da Operation dona do Bar**, não pelos da festa
- **Agregado alvo:** Partner roster
- **Sugestão:** fica
- **Decisão:** fica (**E2**)
- **Pergunta:** —

---

## 6. Roster / papéis de worker

### R-080 — Worker da festa: login `partyId` + `accessCode`
- **Fonte:** `Worker/Login/controller.ts` — `active: true`; JWT 12h `{ id, name, type, place, partyId }`
- **Ator:** worker
- **Quando:** POST `/worker/login/`
- **Se:** código bate
- **Então:** sessão operacional da **Operation** (não de um Bar isolado)
- **Agregado alvo:** Partner (roster) + auth (JWT depois)
- **Sugestão:** fica o roster; JWT = auth
- **Decisão:** fica (escopo = Operation, E2)
- **Pergunta:** —

### R-081 — Papéis da festa: manager, reader, mounter (cashier/doorman = UI)
- **Fonte:** `WorkerModel` comment `scanner | mounter | manager`. Add-worker (só `type==="manager"`) aceita `name, type, partyId`; `accessCode: "teste"`, `ownerId: 1` hardcoded. UI AddWorker oferece reader/cashier. Login admin roteia só mounter→mounter, reader→scanner, manager→manager. Página doorman **existe** sem `type`. `get-all-party-worker` lista ativos `type !== manager`
- **Ator:** manager
- **Quando:** POST `/worker/manager/add-worker/`
- **Se:** caller manager
- **Então:** cria worker. **Read QR não checa type**
- **Agregado alvo:** Partner roster
- **Sugestão:** fica papéis Bar (reader, mounter, cashier, manager); doorman = role
- **Decisão:** fica. **Doorman é role** (autoriza o fluxo de porta). CASHIER é role (v1)
- **Pergunta:** —

### R-082 — Worker da loja: temporário, JWT na criação, papéis numéricos
- **Fonte:** `WorkerType` READER=1, MOUNTER=2, MANAGER=3, CASHIER=4. `create-temporary-worker.usecase.ts` — `expirationDate` gravada; devolve `accessJwt` `{ shopId, workerId }`. `verify-worker-access.usecase.ts` checa `active: true` **somente** — **não** checa `expirationDate`. tap-store add-worker drawer: rádios **READER e CASHIER** só. Papel **não** é enforced em purchase-order
- **Ator:** owner / manager da loja
- **Quando:** criar worker temporário
- **Se:** shop existe
- **Então:** QR/JWT de acesso ao PDV
- **Agregado alvo:** Partner roster (escopo = Operation, E2)
- **Sugestão:** fica (v1 Bar)
- **Decisão:** fica. Um modelo de Worker por Operation (loja e festa iguais). Role autoriza tela, não cria outro agregado
- **Pergunta:** —

### R-083 — Promoter não é worker
- **Fonte:** tabela `promoter` (customerId + partyId); login Google; UI `/invite/.../management`
- **Ator:** customer com papel de divulgação
- **Quando:** Ticketing ligado
- **Se:** associado à festa
- **Então:** cria convites; **não** lê ficha, **não** monta drink
- **Agregado alvo:** Ticketing
- **Sugestão:** depois
- **Decisão:** —
- **Pergunta:** —

### R-084 — Owner não é worker
- **Fonte:** `login-owner.usecase.ts` — email/senha AccessUser → JWT `{ ownerId, accessUserId, storesId }`
- **Ator:** Partner
- **Quando:** backoffice loja (`tap-store`)
- **Se:** senha confere e há Owner
- **Então:** gestão da Store/Shop (workers, catálogo, transferências)
- **Agregado alvo:** auth (login) + Partner
- **Sugestão:** fica o ator; login = auth (depois)
- **Decisão:** fica
- **Pergunta:** —

### R-085 — Atribuição papel → serviço da Operation
- **Fonte:** UI labels tap-web/tap-store
- **Ator:** —
- **Quando:** —
- **Se:** —
- **Então:**

| Papel legado | Serviço | Faz (observado na UI / rotas) |
|--------------|---------|--------------------------------|
| READER / reader / “Atendente” | Bar | Lê QR da ficha |
| MOUNTER / mounter / “Montador” | Bar | Fila pós-pagamento (entrega) — **não** é `COMPLETED` da saga |
| CASHIER / “Vendedor de Ficha” | Bar | Emite ficha presencial (v1) |
| MANAGER | Operation | Workers, lotes, métricas |
| DOORMAN | Ticketing | Check-in / pulseira; **não** vende ingresso |
| Promoter | Ticketing | Convites |

- **Agregado alvo:** Partner roster
- **Sugestão:** fica o mapa; montagem/entrega pós-pago = `order`, não partner
- **Decisão:** fica. Escopo do worker = **Operation** (E2). Bar anexado de outro Partner usa o roster **daquela** Operation
- **Pergunta:** —

---

## 7. Parece partner, mas é outro serviço

### R-090 — Identidade (Google, OTP, pendent phone+CPF, JWT customer/owner/worker)
- **Fonte:** `auth/google-sign-in`, `register-pendent-data`, `login-owner`, worker JWT. UI bloqueia compra/ficha se `status !== "ready"`
- **Agregado alvo:** auth
- **Sugestão:** não fica no partner
- **Decisão:** não fica
- **Pergunta:** —

### R-091 — Wallet, cartão, PIX, Seller IOPay, saldo, `io_customer_id` do comprador
- **Fonte:** módulos `payment/`, `third-party/payment/`, ADR-008
- **Agregado alvo:** payment
- **Sugestão:** não fica no partner (`sellerId` é referência; IOPay = payment)
- **Decisão:** não fica
- **Pergunta:** —

### R-092 — Ficha, leitura, saga Reserve→Pay→Confirm, caixa, fila montador, `serviceStatus`
- **Fonte:** create-order, PaymentToken, purchase-order, read-qrcode, cashier tokens. `COMPLETED` no tap-eda ≠ bebida entregue
- **Agregado alvo:** order (Ficha + Order)
- **Sugestão:** não fica no partner
- **Decisão:** não fica (CASHIER dispara fluxo de `order`, papel vive no roster)
- **Pergunta:** —

### R-093 — SKU, preço da oferta, estoque de drink, toggle available
- **Fonte:** `product`, `shop_products`, `party_stock`
- **Agregado alvo:** inventory
- **Sugestão:** não fica no partner
- **Decisão:** não fica (oferta é do **Bar**)
- **Pergunta:** —

### R-094 — Transferência / conta bancária da Store
- **Fonte:** `create-transfer`, `store_bank_account`, rotas store com `storeOwnerGuard`
- **Agregado alvo:** payment (saque do Seller)
- **Sugestão:** não fica no partner
- **Decisão:** não fica
- **Pergunta:** —

### R-095 — `register-pendent-data` atualiza invite por **phone**
- **Fonte:** `register-pendent-data.usecase.ts` — depois de gravar CPF/phone, `inviteRepository.find({ phone })` e **sobrescreve** `invitedByCustomerId` com o customer que acabou de se registrar. Matching real de convite no login é por **document**
- **Agregado alvo:** auth / Ticketing
- **Sugestão:** dúvida — parece bug, não regra
- **Decisão:** **não fica** (tratar como bug legado; convite casa por CPF)
- **Pergunta:** —

### R-096 — Juros de parcela, taxa de serviço, Socket.IO de token
- **Fonte:** `getInterestTax` no webclient docs; checkout WS `update_payment_token`
- **Agregado alvo:** payment / realtime / order
- **Sugestão:** não fica no partner
- **Decisão:** não fica
- **Pergunta:** —

---

## 8. Fora

### R-100 — Hardcodes (`partyId=1/3/5`, shop `1`, accessCode `"teste"`, `ownerId: 1`, blacklist CPF)
- **Fonte:** UIs e `add-worker` / `createInvite`
- **Sugestão:** não fica
- **Decisão:** não fica
- **Pergunta:** —

### R-101 — Landing, confetti, logos, analytics `analyze_data` / last-sales como produto
- **Fonte:** tap-web management; `fora-de-escopo.md` no webclient
- **Sugestão:** não fica no partner v1 (métricas = depois)
- **Decisão:** não fica
- **Pergunta:** —

### R-102 — Dual HTTP client, Socket URL HML hardcoded, `worker.guard` sem `next()` após auth
- **Fonte:** docs frontend; `worker.guard.ts` (`// return next();`)
- **Sugestão:** não fica (infra / bug)
- **Decisão:** não fica
- **Pergunta:** —

### R-103 — tap-sales chama `POST /store/create-*` vs API `POST /sales/create-*`
- **Fonte:** `tap-sales` vs `sales.routes.ts` / `store.routes.ts` sem create-owner
- **Sugestão:** não fica (infra de rota)
- **Decisão:** não fica
- **Pergunta:** —

### R-104 — Endereço IOPay hardcoded no createCustomer do Owner
- **Fonte:** `create-customer.usecase.ts` (“Rua Orobo”…)
- **Sugestão:** não fica
- **Decisão:** não fica
- **Pergunta:** —

---

## Divergência `_old` vs novo (ingresso)

| Fluxo | Rota | Invite? | Paga de verdade? | Promoter bonus |
|-------|------|---------|------------------|----------------|
| Cartão novo | `/payment/buy-ingress` **ativa** | Não | Sim (IOPay) | Não |
| Cartão antigo | mesma path, **comentada** em `_old` | Sim | Sim | Sim (+500 / cortesia@5) |
| Cartão “event” | `/payment/buy-event-ingress` ativa (UI party 3) | Não | Sim | Não |
| PIX novo | `/payment/ingress-pix-transactions` | Não | Sim (prod) | Não |
| PIX manager old | `/payment/buy-ingress-pix` | Sim | Não (só grava) | Não |
| Cortesia | `/party/create-free-ingress` | Não | Method 5 | — |
| Porta | `/party/management/authorize-entry` | Check off | Valor informado, sem gateway | — |

Ficha: festa = Mongo Token + JWT QR; loja = Mongo Order + orderId QR. Mesmo fato de negócio.

---

## Tabela de validação

| Id | Título | Decisão |
|----|--------|---------|
| R-001–004 | Partner / CPF / login / inativo | fica |
| R-005 | Máx. 1 PF | **não fica** (N Sellers) |
| R-006–007 | CNPJ único / PF vs PJ | fica (no Seller) |
| R-008 | Seller no legado = Store | **A3** (lista Partner, Operation escolhe, Bar herda) |
| R-009 | Owner io_customer | não fica |
| R-010 | Create Shop | fica = **create Bar** |
| R-011 | Hierarquia | Store some; Shop≠Operation |
| R-012 | Sem create-party sales | fica; EVENT sempre Partner |
| R-020 | Party = EVENT | fica |
| R-021 | Shop = ESTABLISHMENT+Bar | **não fica** (Shop = Bar) |
| R-022 | Store ≠ Operation | fica |
| R-023–024 | Expediente / hardcodes | não fica |
| R-030–031, 033–034 | Lote / um ativo / preço / 1 Ticket | fica |
| R-032 | Capacidade | **fica** (saga; Ticketing participante) |
| R-035 / R-114 | Convite | **flag `requiresInvite`** |
| R-036 | Promoter | depois |
| R-037 | Cortesia | fica; **consumo de vaga opcional** |
| R-038 | Autorizar entrada vende ingresso | **não fica** |
| R-039 | Pulseira / porta | fica; role Doorman |
| R-040 | Ingresso no evento (gerente) | **fica (D3):** registrar já-pago **e** PIX gateway |
| R-041 | BuyIngress = Order | fica |
| R-050–056, 059 | Catálogo / ficha / leitura | não fica no partner |
| R-057–058 | Caixa | **fica** CASHIER v1 |
| R-070 | requiresValidTicket | **não fica** (sem flag) |
| R-071–072 | Combinações | fica + N Bars |
| R-073 | party_shop | fato = anexo EVENT↔Bar |
| R-080–082, 084–085 | Roster | fica; **E2** Operation |
| R-083 | Promoter ≠ worker | depois |
| R-090–094, 096 | Outros serviços | não fica |
| R-095 | Invite por phone | **não fica** (bug) |
| R-100–104 | Fora | não fica |
| R-110–115 | N Operations, N Sellers, N Bars, Seller p/ Bar, invite flag, sempre Partner | fica |
| R-116 | EVENT anexa Bar de outro Partner | fica |
| R-117 | Worker na Operation | fica |

---

## Validação

Nenhuma pergunta aberta. **Status: `validado`.**

Este arquivo é o briefing para o agente de implementação. Fatia v1 combinada: **Operation + Bar** (ESTABLISHMENT primeiro). Ticketing (lotes, convite, porta, emissão D3, saga de vaga) é a fatia seguinte — já inventariada aqui.

**D3 (fechado):** gerente da EVENT emite Ticket no evento de dois jeitos — (1) registrar já-pago sem gateway; (2) gerar PIX IOPay. Doorman só check-in. App do convidado continua vendendo cartão/PIX.

