import type { DomainEventEnvelope } from '../../src/application/@shared/domain-event.envelope';

export const FIXTURE_INBOUND_EVENT_ID = 'evt-in-1';

export function makeInboundEnvelope<T extends object>(
  eventType: string,
  payload: T,
  overrides: Partial<DomainEventEnvelope<T>> = {},
): DomainEventEnvelope<T> {
  return {
    eventId: FIXTURE_INBOUND_EVENT_ID,
    eventType,
    eventVersion: 1,
    occurredAt: '2026-06-08T12:00:00.000Z',
    producer: 'inventory-service',
    correlationId: 'corr-1',
    payload,
    ...overrides,
  };
}
