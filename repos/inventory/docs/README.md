# inventory — Documentação para LLMs

> O docset **canônico** de padrões (arquitetura, camadas, eventos, outbox, convenções e receitas) está em [`repos/order/docs/`](../../order/docs/README.md). Leia-o integralmente antes de escrever código neste serviço — as decisões são comuns a todos os write-models (`order`, `payment`, `inventory`).

Este diretório documenta **apenas o que diverge** do canônico para o `inventory`.

## Índice local

| Arquivo | O que contém |
|---------|--------------|
| [`05-infrastructure-layer.md`](./05-infrastructure-layer.md) | Diferenças na camada de infraestrutura do inventory em relação ao `order` (ex.: queries de leitura). |

## Contexto do serviço

- **Porta:** 4004 (GraphQL)
- **Schema PG:** `inventory`
- **Producer:** `inventory-service`
- **Consome:** `order.inventory-reservation-requested`, `order.inventory-confirmation-requested`, `order.inventory-release-requested`
- **Emite:** `inventory.reserved`, `inventory.confirmed`, `inventory.released`, `inventory.failed`

Para o fluxo completo da saga, consulte [`docs/servicos-e-eventos.md`](../../../docs/servicos-e-eventos.md).
