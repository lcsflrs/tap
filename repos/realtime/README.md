# `realtime`

Fan-out de eventos do exchange `tap-eda.events` para clientes via GraphQL
Subscriptions sobre WebSocket.

A documentação autoritativa do serviço (papel, decisões, schema, variáveis
de ambiente, exemplos) vive em [`docs/README.md`](./docs/README.md).

## Scripts

```bash
bun run start:dev    # watch mode
bun run start        # produção (após build)
bun run build        # nest build → dist/
bun run lint         # eslint --fix
```

A partir do root do monorepo: `bun dev:realtime`.
