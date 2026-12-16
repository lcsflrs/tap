import { useEffect, useState } from "react";

export const ROUTES = {
  cadastrar: "#/cadastrar",
  monitor: "#/monitor",
  checkout: "#/store/checkout",
  catalog: (id: string) => `#/catalog/${encodeURIComponent(id)}`,
} as const;

export type RouteId = "cadastrar" | "monitor" | "catalog" | "checkout";

export type AppRoute =
  | { id: "cadastrar" }
  | { id: "monitor" }
  | { id: "checkout" }
  | { id: "catalog"; catalogId: string; search: URLSearchParams };

const DEFAULT_ROUTE: AppRoute = { id: "cadastrar" };

const CATALOG_HASH = /^#\/catalog\/([^/?]+)(?:\?(.*))?$/;

function parseHashSearch(raw: string | undefined): URLSearchParams {
  return new URLSearchParams(raw ?? "");
}

function read(): AppRoute {
  const hash = typeof window === "undefined" ? "" : window.location.hash;

  if (hash === ROUTES.cadastrar || hash.startsWith("#/cadastrar?")) {
    return { id: "cadastrar" };
  }
  if (hash === ROUTES.monitor || hash.startsWith("#/monitor?")) {
    return { id: "monitor" };
  }
  if (hash === ROUTES.checkout || hash.startsWith("#/store/checkout")) {
    return { id: "checkout" };
  }

  const catalogMatch = CATALOG_HASH.exec(hash);
  if (catalogMatch?.[1]) {
    return {
      id: "catalog",
      catalogId: decodeURIComponent(catalogMatch[1]),
      search: parseHashSearch(catalogMatch[2]),
    };
  }

  return DEFAULT_ROUTE;
}

export function navigateHash(hash: string) {
  if (!hash.startsWith("#")) {
    window.location.hash = `#${hash}`;
    return;
  }
  window.location.hash = hash;
}

/**
 * Roteamento minimalista por hash (sem react-router).
 * Rotas: `#/cadastrar`, `#/monitor`, `#/store/checkout`, `#/catalog/:id[?query]`.
 */
export function useHashRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(read);

  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}
