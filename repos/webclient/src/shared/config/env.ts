const defaultApiGatewayHttpUrl = "http://localhost:4001/graphql";
const defaultRealtimeWsUrl = "ws://localhost:4005/graphql";

export const env = {
  /** Endpoint do BFF (mutations + queries de write/read transacionais). */
  apiGatewayHttpUrl:
    import.meta.env.VITE_API_GATEWAY_GRAPHQL_URL ?? defaultApiGatewayHttpUrl,
  /** Endpoint do realtime (subscriptions ao vivo + queries de monitoramento). */
  realtimeWsUrl:
    import.meta.env.VITE_REALTIME_WS_URL ?? defaultRealtimeWsUrl,
} as const;
