const defaultGraphqlUrl = "http://localhost:4001/graphql";

export const env = {
  graphqlHttpUrl: import.meta.env.VITE_GRAPHQL_URL ?? defaultGraphqlUrl,
} as const;
