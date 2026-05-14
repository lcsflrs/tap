/**
 * Tipos e parser do envelope canônico de eventos do `tap-eda`.
 *
 * Este arquivo é uma **cópia consumer-side** do que vive em
 * `repos/{order,payment,inventory}/src/application/@shared/domain-event.envelope.ts`.
 * O `realtime` só consome — não constrói envelopes — então omitimos os
 * helpers `build*`/`new*`. Estrutura mantida idêntica para que qualquer
 * mudança de contrato seja visível em todos os serviços.
 */

export const DOMAIN_EVENT_ENVELOPE_VERSION = 1 as const;

export type EventMetadata = {
  traceId?: string;
  environment?: string;
};

export type DomainEventEnvelope<T = unknown> = {
  eventId: string;
  eventType: string;
  eventVersion: number;
  occurredAt: string;
  producer: string;
  correlationId: string;
  causationId?: string;
  payload: T;
  metadata?: EventMetadata;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Valida estruturalmente um envelope recebido do broker antes de republicar
 * no PubSub. Retorna `null` quando o payload é inválido — o consumer deve
 * descartar (já fizemos `ack` na fila para não travar o canal com mensagem
 * mal-formada vinda de produtor antigo).
 */
export function parseDomainEventEnvelope<T = unknown>(
  raw: unknown,
): DomainEventEnvelope<T> | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.eventId !== 'string') return null;
  if (typeof raw.eventType !== 'string') return null;
  if (typeof raw.eventVersion !== 'number') return null;
  if (typeof raw.occurredAt !== 'string') return null;
  if (typeof raw.producer !== 'string') return null;
  if (typeof raw.correlationId !== 'string') return null;
  if (!('payload' in raw)) return null;
  if (raw.causationId !== undefined && typeof raw.causationId !== 'string') {
    return null;
  }
  return raw as DomainEventEnvelope<T>;
}
