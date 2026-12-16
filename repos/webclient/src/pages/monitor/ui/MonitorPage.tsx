import { useMemo, useState } from "react";
import { toast } from "@/shared/lib/toast";
import {
  buildRandomOrderPayload,
  mapOrderFormToCreateInput,
  useCreateOrder,
} from "@/features/order/create-order";
import {
  useDomainEvents,
  useServicesHealth,
} from "@/features/monitor";
import type {
  DomainEventDto,
  HealthDependencyDto,
  ServiceHealthDto,
} from "@/entities/service-health/model/types";
import { orderStatusLabel, eventColorClass, eventLabel } from "@/features/monitor/lib/event-labels";
import { useNow } from "@/shared/lib/use-now";
import "./monitor.css";

function formatUptime(seconds: number | null): string {
  if (seconds == null) return "—";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatRelativeTime(iso: string, now: number): string {
  const diff = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (diff < 1) return "agora";
  if (diff < 60) return `há ${diff}s`;
  if (diff < 3600) return `há ${Math.floor(diff / 60)}m`;
  return `há ${Math.floor(diff / 3600)}h`;
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "ok":
      return "monitor-badge monitor-badge--ok";
    case "degraded":
      return "monitor-badge monitor-badge--degraded";
    case "unreachable":
      return "monitor-badge monitor-badge--down";
    default:
      return "monitor-badge";
  }
}

function depDotClass(status: string): string {
  return status === "up" ? "monitor-dot monitor-dot--up" : "monitor-dot monitor-dot--down";
}

type ServiceCardProps = { svc: ServiceHealthDto; now: number };

function ServiceCard({ svc, now }: ServiceCardProps) {
  return (
    <article
      className={
        "monitor-card" +
        (svc.reachable ? "" : " monitor-card--unreachable")
      }
      aria-label={`Status do serviço ${svc.service}`}
    >
      <header className="monitor-card-header">
        <h3 className="monitor-card-title">{svc.service}</h3>
        <span className={statusBadgeClass(svc.status)}>{svc.status}</span>
      </header>
      <p className="monitor-card-url" title={svc.url}>
        {svc.url}
      </p>
      <dl className="monitor-card-meta">
        <div>
          <dt>Uptime</dt>
          <dd>{formatUptime(svc.uptimeSeconds)}</dd>
        </div>
        <div>
          <dt>Último check</dt>
          <dd>{formatRelativeTime(svc.lastCheckedAt, now)}</dd>
        </div>
      </dl>
      {svc.dependencies.length > 0 && (
        <ul className="monitor-deps">
          {svc.dependencies.map((d: HealthDependencyDto) => (
            <li key={d.name} className="monitor-dep">
              <span className={depDotClass(d.status)} aria-hidden="true" />
              <span className="monitor-dep-name">{d.name}</span>
              <span className="monitor-dep-status">{d.status}</span>
              {d.details && (
                <span className="monitor-dep-details" title={d.details}>
                  {d.details}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {!svc.reachable && svc.lastError && (
        <p className="monitor-card-error" title={svc.lastError}>
          {svc.lastError}
        </p>
      )}
    </article>
  );
}

type EventRowProps = { evt: DomainEventDto; now: number };

function EventRow({ evt, now }: EventRowProps) {
  const payloadPreview = useMemo(() => {
    try {
      const obj = JSON.parse(evt.payloadJson);
      if (obj && typeof obj === "object") {
        const orderId = (obj as Record<string, unknown>).orderId;
        if (typeof orderId === "string") {
          return `orderId=${orderId.slice(0, 8)}`;
        }
      }
      return "";
    } catch {
      return "";
    }
  }, [evt.payloadJson]);

  return (
    <li className="monitor-event">
      <span className="monitor-event-time">
        {formatRelativeTime(evt.occurredAt, now)}
      </span>
      <span className="monitor-event-producer">{evt.producer}</span>
      <span
        className={`monitor-event-type ${eventColorClass(evt.eventType)}`.trim()}
        title={evt.eventType}
      >
        {eventLabel(evt.eventType)}
      </span>
      <span className="monitor-event-corr" title={evt.correlationId}>
        corr={evt.correlationId.slice(0, 8)}
      </span>
      {payloadPreview && (
        <span className="monitor-event-extra">{payloadPreview}</span>
      )}
    </li>
  );
}

export function MonitorPage() {
  const { services, loadingInitial, snapshotError, streamError } =
    useServicesHealth();
  const { events, error: eventsError } = useDomainEvents();
  const { createOrder, loading: mutationLoading } = useCreateOrder();
  const [randomSubmitting, setRandomSubmitting] = useState(false);
  const now = useNow();

  const busy = mutationLoading || randomSubmitting;

  async function handleRandomOrder() {
    setRandomSubmitting(true);
    try {
      const input = mapOrderFormToCreateInput(buildRandomOrderPayload());
      const result = await createOrder({ variables: { input } });
      if (result.error) {
        toast.error(result.error.message);
        return;
      }
      const order = result.data?.createOrder;
      if (!order) {
        toast.error("Resposta sem pedido.");
        return;
      }
      toast.success(
        `Pedido #${order.id.slice(0, 8)} — ${orderStatusLabel(order.status)} (corr ${order.correlationId.slice(0, 8)})`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Não foi possível cadastrar o pedido.",
      );
    } finally {
      setRandomSubmitting(false);
    }
  }

  return (
    <div className="monitor-page">
      <header className="monitor-page-header">
        <div className="monitor-page-header-row">
          <div className="monitor-page-header-text">
            <h1>Monitoramento</h1>
            <p className="monitor-page-subtitle">
              Status de cada serviço (poll do <code>realtime</code>) e timeline
              ao vivo dos eventos publicados no broker.
            </p>
          </div>
          <button
            type="button"
            className="monitor-btn monitor-btn--primary"
            disabled={busy}
            onClick={() => void handleRandomOrder()}
          >
            {busy ? "Enviando…" : "Inserir pedido aleatório"}
          </button>
        </div>
      </header>

      <section aria-labelledby="monitor-services-title">
        <h2 id="monitor-services-title" className="monitor-section-title">
          Serviços
        </h2>
        {snapshotError && (
          <p className="monitor-error" role="alert">
            Falha ao carregar snapshot: {snapshotError.message}
          </p>
        )}
        {streamError && (
          <p className="monitor-error" role="alert">
            Subscription de health offline: {streamError.message}
          </p>
        )}
        {loadingInitial ? (
          <p className="monitor-empty">Carregando…</p>
        ) : services.length === 0 ? (
          <p className="monitor-empty">Nenhum serviço sendo observado.</p>
        ) : (
          <div className="monitor-grid">
            {services.map((svc) => (
              <ServiceCard key={svc.service} svc={svc} now={now} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="monitor-events-title">
        <h2 id="monitor-events-title" className="monitor-section-title">
          Eventos da saga (últimos 100)
        </h2>
        {eventsError && (
          <p className="monitor-error" role="alert">
            Subscription de eventos offline: {eventsError.message}
          </p>
        )}
        {events.length === 0 ? (
          <p className="monitor-empty">
            Aguardando eventos… Use o botão acima ou cadastre um pedido na aba
            “Cadastrar Pedido”.
          </p>
        ) : (
          <ul className="monitor-events">
            {events.map((evt) => (
              <EventRow key={evt.eventId} evt={evt} now={now} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
