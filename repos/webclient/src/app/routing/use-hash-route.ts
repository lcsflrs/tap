import { useEffect, useState } from "react";

export const ROUTES = {
  cadastrar: "#/cadastrar",
  monitor: "#/monitor",
} as const;

export type RouteId = keyof typeof ROUTES;

const DEFAULT_ROUTE: RouteId = "cadastrar";

function read(): RouteId {
  const hash = typeof window === "undefined" ? "" : window.location.hash;
  for (const [id, value] of Object.entries(ROUTES) as [RouteId, string][]) {
    if (hash === value) return id;
  }
  return DEFAULT_ROUTE;
}

/**
 * Roteamento minimalista por hash. Suficiente pra app de 2 telas — evita
 * adicionar `react-router-dom` só pra navegação cliente-only.
 */
export function useHashRoute(): RouteId {
  const [route, setRoute] = useState<RouteId>(read);

  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}
