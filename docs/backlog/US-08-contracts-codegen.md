# US-08 — `@tap/contracts` com codegen real a partir do `.proto`

**Tier:** 2 (fonte única de verdade)
**Tipo:** Débito técnico / contratos
**Depende de:** US-04 (workspace, para consumir o pacote por nome)
**Relacionada:** US-07 (fazer as duas na mesma janela evita mover os mesmos imports duas vezes)

---

## História

> Como **desenvolvedor ou agente alterando o contrato gRPC entre `api-gateway` e `order`**,
> quero **que os tipos TypeScript sejam gerados a partir do `.proto` e que os serviços dependam do pacote por nome**,
> para que **seja impossível o contrato divergir entre produtor e consumidor sem que o build acuse**.

---

## Contexto e evidência

A migração de `graphql-request` para gRPC foi concluída no código, mas o benefício central — contrato tipado e verificável — foi perdido. Os tipos existem em **três cópias escritas à mão**:

| Arquivo | Conteúdo |
|---|---|
| `repos/contracts/src/order/v1/order.ts` | interfaces + `GrpcStream` + `OrderServiceClient` |
| `repos/api-gateway/src/infrastructure/grpc/order-grpc.types.ts` | mesmas interfaces + `GrpcStream` + `OrderServiceClient` |
| `repos/order/src/infrastructure/grpc/order-grpc.types.ts` | mesmas interfaces, sem a parte de cliente |

Os dois últimos carregam literalmente o comentário `/** Keep in sync with repos/contracts/src/order/v1/order.ts */` — um contrato mantido por convenção humana é um contrato que vai divergir.

Outros pontos:

- `repos/contracts/src/order/v1/order.ts` **não é código gerado**: não há header de gerador, nem runtime protobuf, nem encoders. São interfaces manuais em camelCase espelhando o `.proto`.
- `repos/contracts/package.json` não tem scripts nem dependências. Não existe `ts-proto`, `protoc` ou `buf` no repositório.
- O único "gate" de proto na raiz é `"proto:lint": "test -f repos/contracts/proto/order/v1/order.proto"` — uma verificação de existência de arquivo.
- **Nem `api-gateway` nem `order` declaram `@tap/contracts` em `package.json`.** Só há entradas obsoletas nos `bun.lock` (`file:../contracts`).
- `proto-path.ts` está duplicado nos dois serviços, com 4 fallbacks relativos e diferença apenas de comentário.

---

## Escopo

### Dentro

1. Adicionar codegen ao `repos/contracts`: script `generate` que produz o TypeScript a partir de `proto/**/*.proto`.
2. Substituir `src/order/v1/order.ts` manual pela saída do gerador; marcar o diretório gerado como tal (header, `.gitattributes` `linguist-generated`, ignorado pelo ESLint).
3. Declarar `@tap/contracts` como dependência real em `repos/api-gateway/package.json` e `repos/order/package.json`.
4. Deletar `order-grpc.types.ts` dos dois serviços e importar do pacote.
5. Mover `proto-path.ts` para o pacote `@tap/contracts`, exportando uma função única de resolução; deletar as duas cópias.
6. Corrigir os `nest-cli.json` de order e api-gateway para copiar o `.proto` a partir da nova localização canônica.
7. Adicionar ao CI (US-05) um passo de **verificação de drift**: rodar `generate` e falhar se `git diff --exit-code` acusar mudança.
8. Substituir o script `proto:lint` da raiz por lint real de proto (via `buf lint`, se `buf` for a ferramenta escolhida) ou removê-lo.

### Fora

- Versionamento/evolução de contrato (`v2`), compatibilidade retroativa, breaking-change detection. O `.proto` já usa `tap.order.v1`; a disciplina de versionamento é assunto de quando houver consumidor externo.
- Contratos de eventos do RabbitMQ (os envelopes/payloads de domínio). Hoje são TypeScript por serviço e continuam assim — a padronização deles é assunto da US-07 (envelope) e não deste pacote.
- Contract testing (Pact).

---

## Critérios de aceite

1. `bun run --cwd repos/contracts generate` regenera o TypeScript a partir do `.proto`, de forma determinística (rodar duas vezes produz o mesmo resultado).
2. `rg "Keep in sync"` no repositório retorna vazio.
3. Não existe mais nenhum arquivo `order-grpc.types.ts` fora de `repos/contracts`.
4. `proto-path.ts` existe uma única vez.
5. `api-gateway` e `order` importam os tipos de `@tap/contracts` e declaram a dependência em `package.json`.
6. Alterar o `.proto` (ex.: renomear um campo) **sem** regenerar faz o CI falhar no passo de drift.
7. Alterar o `.proto` **e** regenerar quebra a compilação dos consumidores que usam o campo antigo — este é o comportamento desejado e deve ser demonstrado no PR.
8. O fluxo `webclient → api-gateway → order` continua funcionando: criar pedido, consultar por id, consultar `eventTimeline`.
9. `bun run build` a partir de um clone limpo funciona sem passo manual de geração (ou o `prepare`/`build` do pacote cuida disso).

---

## Notas técnicas

- **Escolha de ferramenta.** Duas opções razoáveis:
  - **`ts-proto`** — simples, sem binário externo além do `protoc`/plugin, e tem a opção `nestJs=true`, que gera interfaces e decorators alinhados ao `@nestjs/microservices`. É o caminho mais curto dado que o consumo é exclusivamente Nest.
  - **`buf`** — adiciona `buf lint` e `buf breaking`, valiosos se o contrato crescer, ao custo de um binário externo no CI.
  Recomendação: **`ts-proto` com `nestJs=true`** agora; migrar para `buf` só se o número de protos crescer.
- O runtime continua usando `@grpc/proto-loader` com o `.proto` em disco (`loader: { keepCase: false, enums: String }`). Portanto **o `.proto` ainda precisa estar disponível em runtime** — o codegen resolve a tipagem, não a distribuição do arquivo. Manter os assets do `nest-cli.json` e a função de resolução de path.
- Atenção ao `keepCase: false`: o loader converte `snake_case` do proto para `camelCase`. A configuração do gerador precisa produzir camelCase para bater com o que chega em runtime. Divergência aqui é silenciosa e só aparece em execução — vale um teste que exercite pelo menos um campo `snake_case` do proto (`total_in_cents`, `correlation_id`).
- Os mappers (`order.grpc.mapper.ts` nos dois serviços) permanecem; são tradução entre proto e DTO/domínio e são legitimamente distintos por direção.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Saída do gerador diferir da forma esperada em runtime (casing, `optional`, enums como string) | Critério 8 exige verificação ponta a ponta; o teste de campo `snake_case` cobre o caso silencioso |
| Código gerado poluir diffs e revisões | Marcar como gerado e excluir do lint; o passo de drift no CI garante que ninguém edite à mão |
| `protoc` indisponível no ambiente de CI | Preferir o plugin distribuído via npm; evitar depender de binário do sistema |
