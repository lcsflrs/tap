import { useSubscription } from "@apollo/client/react";
import { useCallback, useState } from "react";
import type { DomainEventDto } from "@/entities/service-health/model/types";
import { DOMAIN_EVENTS_SUBSCRIPTION } from "../api/monitor.graphql";

type SubscriptionData = { domainEvents: DomainEventDto };

const MAX_EVENTS = 100;

/**
 * Janela deslizante dos N eventos mais recentes recebidos do realtime.
 * Não persiste fora da memória — refresh = começa do zero (intencional;
 * o realtime é "live", quem quer histórico vai à query do order).
 *
 * Acumula via `onData` (event handler) em vez de `useEffect` para evitar
 * re-renders em cascata e satisfazer `react-hooks/set-state-in-effect`.
 */
export function useDomainEvents() {
  const [events, setEvents] = useState<DomainEventDto[]>([]);

  const append = useCallback((evt: DomainEventDto) => {
    setEvents((prev) => {
      if (prev.some((e) => e.eventId === evt.eventId)) return prev;
      const next = [evt, ...prev];
      return next.length > MAX_EVENTS ? next.slice(0, MAX_EVENTS) : next;
    });
  }, []);

  const sub = useSubscription<SubscriptionData>(DOMAIN_EVENTS_SUBSCRIPTION, {
    onData: ({ data }) => {
      const evt = data.data?.domainEvents;
      if (evt) append(evt);
    },
  });

  return { events, error: sub.error };
}
