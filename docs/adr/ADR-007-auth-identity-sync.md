# ADR-007 — `auth` é identity síncrono (não participante da saga)

**Status:** Aceito

## Contexto

O webclient precisa de login por Google e email OTP sem depender da API Tap legada. O monorepo já tem write-models EDA (`order`, `payment`, `inventory`) com outbox/RabbitMQ, e um `api-gateway` BFF puro ([ADR-006](./ADR-006-api-gateway-bff-puro.md)).

Colocar OTP/JWT/usuário no gateway quebraria o BFF. Tratar `auth` como participante da saga (outbox + exchange) seria overkill: login é request/response síncrono, sem orquestração multi-serviço no v1.

## Decisão

Criar `repos/auth` como **serviço de identidade síncrono**:

- Schema Postgres próprio (`?schema=auth`).
- Prisma + handlers CQRS + `@Transactional()` onde houver mutação.
- Expõe **gRPC** (`tap.auth.v1`); o `api-gateway` é a única porta do webclient (GraphQL → gRPC).
- **Sem** RabbitMQ, outbox, event store ou `ProcessedInboundEvent` no v1.
- Usa `@tap/kernel` só onde cabe (`PrismaModule`, `AllExceptionsFilter`, VOs); não copia scaffolding EDA.

RPCs iniciais: `RequestEmailOtp`, `VerifyEmailOtp`, `SignInGoogle`.

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|-------------|------------------------|
| Auth dentro do `api-gateway` | Viola ADR-006; mistura domínio com BFF |
| Auth como write-model EDA completo | Sem consumidor de eventos no v1; complexidade sem benefício |
| Continuar na Tap API legada | Projetos não devem se acoplar; legado fora de escopo |

## Consequências

- **Positivas:** fronteira clara; gateway permanece fino; receita de saga participante não é forçada onde não cabe.
- **Negativas:** dois “estilos” de serviço no monorepo (EDA vs sync); agentes precisam ler este ADR antes de adicionar outbox ao auth.
- **Gatilho de revisão:** quando outro serviço precisar reagir a `user.registered` / `user.updated`, avaliar event store + outbox no auth (ou projection via realtime) — sem mover domínio para o gateway.
