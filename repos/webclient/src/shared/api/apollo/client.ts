import { ApolloClient, HttpLink, InMemoryCache } from "@apollo/client";
import { env } from "@/shared/config/env";

export function createApolloClient(): ApolloClient {
  return new ApolloClient({
    link: new HttpLink({
      uri: env.graphqlHttpUrl,
      credentials: "omit",
    }),
    cache: new InMemoryCache(),
    defaultOptions: {
      watchQuery: { fetchPolicy: "no-cache" },
      query: { fetchPolicy: "no-cache" },
      mutate: { fetchPolicy: "no-cache" },
    },
  });
}
