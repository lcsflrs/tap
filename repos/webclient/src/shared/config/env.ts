const defaultApiGatewayHttpUrl = "http://localhost:4001/graphql";
const defaultRealtimeWsUrl = "ws://localhost:4005/graphql";
const defaultTapApiUrl = "http://localhost:5000";

type TapEnvironment = "dev" | "hml" | "prod";

function resolveTapApiUrl(environment: TapEnvironment, override?: string): string {
  if (override) return override;
  if (environment === "prod") return "https://api.tapapp.com.br";
  if (environment === "hml") return "https://hml.api.tapapp.com.br";
  return defaultTapApiUrl;
}

const tapEnvironment = (import.meta.env.VITE_TAP_ENVIRONMENT ??
  "dev") as TapEnvironment;

export const env = {
  /** Endpoint do BFF GraphQL (tap-eda). */
  apiGatewayHttpUrl:
    import.meta.env.VITE_API_GATEWAY_GRAPHQL_URL ?? defaultApiGatewayHttpUrl,
  /** Endpoint do realtime GraphQL (tap-eda). */
  realtimeWsUrl: import.meta.env.VITE_REALTIME_WS_URL ?? defaultRealtimeWsUrl,
  /** Ambiente da API Tap (store / auth / payment). */
  tapEnvironment,
  /** Base URL REST da API Tap (legado). */
  tapApiUrl: resolveTapApiUrl(
    tapEnvironment,
    import.meta.env.VITE_TAP_API_URL,
  ),
  /** Google OAuth client ID (GIS / @react-oauth/google). */
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "",
  /** true quando ambiente de produção Tap. */
  isTapProd: tapEnvironment === "prod",
} as const;
