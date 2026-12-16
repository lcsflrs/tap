/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GRAPHQL_URL?: string;
  readonly VITE_API_GATEWAY_GRAPHQL_URL?: string;
  readonly VITE_REALTIME_WS_URL?: string;
  readonly VITE_TAP_ENVIRONMENT?: "dev" | "hml" | "prod";
  readonly VITE_TAP_API_URL?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
