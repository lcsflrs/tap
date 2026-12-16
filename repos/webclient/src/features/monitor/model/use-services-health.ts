import { useQuery, useSubscription } from "@apollo/client/react";
import { useCallback, useMemo, useState } from "react";
import type { ServiceHealthDto } from "@/entities/service-health/model/types";
import {
  SERVICES_HEALTH_QUERY,
  SERVICE_HEALTH_CHANGED_SUBSCRIPTION,
} from "../api/monitor.graphql";

type SnapshotData = { servicesHealth: ServiceHealthDto[] };
type ChangeData = { serviceHealthChanged: ServiceHealthDto };

/**
 * Estratégia de merge:
 *
 * - `useQuery` retorna o snapshot inicial em `data`. Lemos direto, sem
 *   copiar pra state local.
 * - `useSubscription` empurra deltas via `onData` (não `useEffect`), e
 *   acumulamos em um Map indexado por `service`.
 *
 * Na composição final (`services`), o stream **sobrepõe** o snapshot por
 * chave: assim que recebemos uma atualização de um serviço, esquecemos
 * o valor estale vindo da query inicial.
 */
export function useServicesHealth() {
  const snapshot = useQuery<SnapshotData>(SERVICES_HEALTH_QUERY, {
    fetchPolicy: "no-cache",
  });

  const [streamUpdates, setStreamUpdates] = useState<
    Map<string, ServiceHealthDto>
  >(() => new Map());

  const merge = useCallback((item: ServiceHealthDto) => {
    setStreamUpdates((prev) => {
      const next = new Map(prev);
      next.set(item.service, item);
      return next;
    });
  }, []);

  const stream = useSubscription<ChangeData>(
    SERVICE_HEALTH_CHANGED_SUBSCRIPTION,
    {
      onData: ({ data }) => {
        const item = data.data?.serviceHealthChanged;
        if (item) merge(item);
      },
    },
  );

  const services = useMemo<ServiceHealthDto[]>(() => {
    const map = new Map<string, ServiceHealthDto>();
    const initial = snapshot.data?.servicesHealth;
    if (initial) {
      for (const item of initial) map.set(item.service, item);
    }
    for (const [name, item] of streamUpdates) map.set(name, item);
    return Array.from(map.values()).sort((a, b) =>
      a.service.localeCompare(b.service),
    );
  }, [snapshot.data, streamUpdates]);

  return {
    services,
    loadingInitial: snapshot.loading && services.length === 0,
    snapshotError: snapshot.error,
    streamError: stream.error,
  };
}
