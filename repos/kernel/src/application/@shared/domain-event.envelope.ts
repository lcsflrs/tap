import { randomUUID } from 'node:crypto';

export const DOMAIN_EVENT_ENVELOPE_VERSION = 1 as const;

export type EventMetadata = {
  traceId?: string;
  environment?: string;
};

/**
 * Envelope de integração gravado no outbox e publicado na fila.
 *
 * O `eventId` aqui é o mesmo gerado pelo `DomainEvent` no domínio; isso
 * amarra o registro do stream (`*DomainEvent`) ao envelope publicado,
 * simplificando rastreabilidade e dedupe no consumidor.
 */
export type DomainEventEnvelope<T> = {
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

export function newCorrelationId(): string {
  return randomUUID();
}

export function buildDomainEventEnvelope<T>(params: {
  eventId: string;
  eventType: string;
  eventVersion: number;
  occurredAt: Date;
  producer: string;
  correlationId: string;
  causationId?: string;
  payload: T;
  metadata?: EventMetadata;
}): DomainEventEnvelope<T> {
  return {
    eventId: params.eventId,
    eventType: params.eventType,
    eventVersion: params.eventVersion,
    occurredAt: params.occurredAt.toISOString(),
    producer: params.producer,
    correlationId: params.correlationId,
    causationId: params.causationId,
    payload: params.payload,
    metadata: params.metadata,
  };
}

export function defaultEventMetadata(): EventMetadata {
  return {
    environment: process.env.NODE_ENV ?? 'development',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Helper consumer-side: valida estruturalmente um envelope recebido do broker
 * antes de processar. Retorna `null` quando o payload é inválido — o consumidor
 * deve lançar `PoisonMessageError` para o kernel mandar a mensagem à DLQ
 * sem passar pela cadeia de retry.
 */
export function parseDomainEventEnvelope<T>(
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
