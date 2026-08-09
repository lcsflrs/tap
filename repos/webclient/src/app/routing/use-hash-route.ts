import { useEffect, useState } from "react";

export const ROUTES = {
  cadastrar: "#/cadastrar",
  monitor: "#/monitor",
  catalog: (id: string) => `#/catalog/${encodeURIComponent(id)}`,
} as const;

export type RouteId = "cadastrar" | "monitor" | "catalog";

export type AppRoute =
  | { id: "cadastrar" }
  | { id: "monitor" }
  | { id: "catalog"; catalogId: string };

const DEFAULT_ROUTE: AppRoute = { id: "cadastrar" };

const CATALOG_HASH = /^#\/catalog\/([^/]+)$/;

function read(): AppRoute {
  const hash = typeof window === "undefined" ? "" : window.location.hash;

  if (hash === ROUTES.cadastrar) return { id: "cadastrar" };
  if (hash === ROUTES.monitor) return { id: "monitor" };

  const catalogMatch = CATALOG_HASH.exec(hash);
  if (catalogMatch?.[1]) {
    return {
      id: "catalog",
      catalogId: decodeURIComponent(catalogMatch[1]),
    };
  }

  return DEFAULT_ROUTE;
}

/**
 * Roteamento minimalista por hash (sem react-router).
 * Rotas estáticas: `#/cadastrar`, `#/monitor`.
 * Rota dinâmica: `#/catalog/:id`.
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
