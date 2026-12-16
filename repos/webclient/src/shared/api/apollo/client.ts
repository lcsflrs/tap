import { ApolloClient, HttpLink, InMemoryCache, split } from "@apollo/client";
import { GraphQLWsLink } from "@apollo/client/link/subscriptions";
import { getMainDefinition } from "@apollo/client/utilities";
import { createClient } from "graphql-ws";
import { env } from "@/shared/config/env";

const AUTH_SESSION_KEY = "tap-auth-session";

let memoryAuthToken: string | null = null;

export function setApolloAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

function readAuthToken(): string | null {
  if (memoryAuthToken) return memoryAuthToken;
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      state?: { session?: { token?: string } };
    };
    return parsed.state?.session?.token ?? null;
  } catch {
    return null;
  }
}

/**
 * O webclient fala com **dois** servidores GraphQL distintos, com schemas
 * disjuntos:
 *
 * - `api-gateway` (HTTP) → mutations transacionais (`createOrder`, ...) e
 *   queries de write-model. Roteador default — qualquer operação não
 *   reconhecida abaixo cai aqui.
 * - `realtime` (WebSocket via `graphql-ws`) → tudo que toca o "live":
 *   subscriptions (`domainEvents`, `serviceHealthChanged`) e a query
 *   `servicesHealth`. Como o `realtime` não publica seu schema no
 *   api-gateway, **precisamos** mandar `servicesHealth` por aqui ou o
 *   api-gateway responde "Unknown type ServiceHealth".
 *
 * O `split` decide pela combinação:
 *   1. operação é subscription → WS;
 *   2. operação tem `operationName` na lista de ops do realtime → WS;
 *   3. resto → HTTP api-gateway.
 *
 * Mantemos UMA instância do Apollo Client (e UM cache) — só o transporte
 * que muda.
 */
const REALTIME_OPERATIONS: ReadonlySet<string> = new Set([
  "ServicesHealth",
  "ServiceHealthChanged",
  "DomainEvents",
]);

export function createApolloClient(): ApolloClient {
  const httpLink = new HttpLink({
    uri: env.apiGatewayHttpUrl,
    credentials: "omit",
    fetch: (uri, options) => {
      const headers = new Headers(options?.headers);
      const token = readAuthToken();
      if (token) headers.set("Authorization", `Bearer ${token}`);
      return fetch(uri, { ...options, headers });
    },
  });

  const wsLink = new GraphQLWsLink(
    createClient({
      url: env.realtimeWsUrl,
      lazy: false,
      retryAttempts: Infinity,
    }),
  );

  const link = split(
    (operation) => {
      if (
        operation.operationName &&
        REALTIME_OPERATIONS.has(operation.operationName)
      ) {
        return true;
      }
      const def = getMainDefinition(operation.query);
      return (
        def.kind === "OperationDefinition" && def.operation === "subscription"
      );
    },
    wsLink,
    httpLink,
  );

  return new ApolloClient({
    link,
    cache: new InMemoryCache(),
    defaultOptions: {
      watchQuery: { fetchPolicy: "no-cache" },
      query: { fetchPolicy: "no-cache" },
      mutate: { fetchPolicy: "no-cache" },
    },
  });
}
