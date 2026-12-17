# US-23 — Segredos obrigatórios, OTP com envio real e validação do login Google

**Tier:** S (segurança pré-lançamento)
**Tipo:** Correção de segurança / funcionalidade ausente
**Depende de:** US-15 (validação de env no bootstrap) ajuda, mas não bloqueia
**Relacionada:** US-21 (guard no gateway)

---

## História

> Como **usuário**,
> quero **receber meu código de login por e-mail e ter meu token emitido com segurança**,
> para que **o login funcione em produção e ninguém consiga forjar uma sessão**.

---

## Contexto e evidência

No `repos/auth` e no `repos/api-gateway`:

1. **Segredos com fallback fixo.** `AuthJwtService.secret` usa `AUTH_JWT_SECRET ?? "dev-auth-jwt-secret-change-me"`. O `GatewayJwtService` repete o mesmo fallback. `OtpService.pepper` usa `"dev-otp-pepper-change-me"`. Um deploy sem a variável sobe e assina tokens com um segredo público no repositório.
2. **Código OTP fixo fora de produção.** `issueOtpCode` retorna `123456` quando `NODE_ENV !== "production"`, e o código é logado. Um deploy com `NODE_ENV` ausente ou `staging` aceita `123456` para qualquer e-mail.
3. **O e-mail nunca é enviado.** `OtpService.request` cria o `EmailOtp` e retorna; não existe mailer no serviço. Em produção o usuário não recebe o código.
4. **Google sem checagem de audience.** `GoogleTokenService` chama `oauth2/v3/userinfo` com o access token. Qualquer access token Google válido, emitido para qualquer app, autentica. O serviço também faz o `upsert` por e-mail sem exigir `email_verified`.
5. **JWT feito à mão** (HS256 com `createHmac`), com o segredo simétrico compartilhado com o gateway, que verifica localmente. Sem `kid`, sem rotação.
6. **Verificação do OTP não é atômica.** Dois `verify` concorrentes com o código correto podem ambos passar (`findFirst` + `update`), e o incremento de `attempts` é lido e escrito em passos separados.
7. `EmailOtp` nunca é limpo.

---

## Escopo

### Dentro

1. Falhar o bootstrap quando `AUTH_JWT_SECRET` ou `AUTH_OTP_PEPPER` não existirem (ou forem o valor de exemplo) em qualquer `NODE_ENV` diferente de `development`/`test`. Valores de dev só com flag explícita.
2. Inverter o padrão do OTP fixo: só ativar com `AUTH_OTP_FIXED_CODE` explícito e nunca com `NODE_ENV` desconhecido.
3. Porta `EmailSender` (classe abstrata, como as demais portas) com adapter real (SMTP ou provedor) e um adapter de log para dev. Template do e-mail e tratamento de falha de envio.
4. Google: validar o ID token (assinatura e `aud` = `GOOGLE_CLIENT_ID`) ou, se mantiver access token, consultar `tokeninfo` e checar `aud`. Exigir `email_verified`.
5. Verificação atômica do OTP: consumir com `updateMany ... where consumedAt is null` e conferir `count`; incremento de tentativas atômico.
6. Limite por e-mail e por IP no pedido de código (além do cooldown de 30s), com bloqueio progressivo.
7. Limpeza periódica de `EmailOtp` expirado (ver US-27).
8. Avaliar a troca do JWT manual por biblioteca revisada (`jose`) e RS256/EdDSA, para que o gateway verifique com chave pública. Se for decidido, registrar em ADR e tratar na US-21 ou numa US própria.

### Fora

- Refresh token, revogação e logout global (US própria).
- MFA além do OTP.

---

## Critérios de aceite

1. Subir o `auth` e o `api-gateway` com `NODE_ENV=production` sem os segredos falha com mensagem clara; com valor de exemplo, também.
2. `NODE_ENV=staging` ou ausente **não** aceita `123456`.
3. Em ambiente com o adapter real, `requestEmailOtp` envia o e-mail; uma falha do provedor retorna erro, não sucesso silencioso.
4. Um access token Google emitido para outro `client_id` é rejeitado; e-mail não verificado é rejeitado.
5. Teste concorrente: duas chamadas simultâneas de `verify` com o código certo geram exatamente um sucesso.
6. Após N pedidos de código para o mesmo e-mail dentro da janela, o serviço bloqueia por um período.
7. Testes unitários atualizados (`otp.service.spec.ts` já existe e está modificado no working tree) e novos para o Google e o `EmailSender`.

---

## Notas técnicas

- A mudança de `NODE_ENV` é **breaking** para quem roda em staging com o código fixo. Documentar no `.env.example`.
- Se o gateway continuar verificando JWT, o segredo compartilhado precisa de um único ponto de leitura e rotação. Com chaves assimétricas o gateway só precisa da pública (e fica mais perto do ADR-006).
- O pepper do OTP é secundário para a segurança (códigos têm 6 dígitos); o importante é o limite de tentativas e a atomicidade.

---

## Riscos

| Risco | Mitigação |
|---|---|
| Quebrar fluxos de dev e de CI que dependem de `123456` | Flag explícita e `.env.example` atualizado |
| Provedor de e-mail fora do ar bloqueia login | Retry com backoff no envio e erro claro ao usuário |
| Trocar o formato do JWT invalida sessões ativas | Aceitar os dois por um período, ou forçar novo login |
