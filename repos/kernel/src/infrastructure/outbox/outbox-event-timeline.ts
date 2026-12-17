import { Inject, Injectable } from '@nestjs/common';
import { EventLogEntry } from '../../application/@shared/event-log-entry.model';
import { KERNEL_PRISMA_CLIENT } from '../prisma/prisma.tokens';

type OutboxTimelineRow = {
  id: string;
  routingKey: string;
  correlationId: string;
  causationId: string | null;
  createdAt: Date;
  envelope: unknown;
};

type OutboxTimelineClient = {
  messageOutbox: {
    findMany: (args: {
      where: { correlationId: string };
      orderBy: { createdAt: 'asc' };
    }) => Promise<OutboxTimelineRow[]>;
  };
};

type PublishedEnvelope = {
  eventId?: string;
  eventType?: string;
  eventVersion?: number;
  producer?: string;
  correlationId?: string;
  causationId?: string | null;
  occurredAt?: string;
  payload?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
};

/**
 * Leitura de debug do fluxo: os eventos que o serviço enfileirou no outbox
 * para um `correlationId`, em ordem cronológica. Alimenta a query
 * `eventTimeline` de cada serviço.
 */
@Injectable()
export class OutboxEventTimeline {
  constructor(
    @Inject(KERNEL_PRISMA_CLIENT)
    private readonly prisma: OutboxTimelineClient,
  ) {}

  async byCorrelationId(correlationId: string): Promise<EventLogEntry[]> {
    const rows = await this.prisma.messageOutbox.findMany({
      where: { correlationId },
      orderBy: { createdAt: 'asc' },
    });

    return rows.map((row) => {
      const envelope = row.envelope as PublishedEnvelope;
      const payload = envelope.payload ?? {};
      const payloadOrderId =
        typeof payload['orderId'] === 'string'
          ? (payload['orderId'] as string)
          : null;
      const occurredAt = envelope.occurredAt
        ? new Date(envelope.occurredAt)
        : row.createdAt;

      return {
        eventId: envelope.eventId ?? row.id,
        eventType: envelope.eventType ?? row.routingKey,
        eventVersion: envelope.eventVersion ?? 1,
        producer: envelope.producer ?? 'unknown',
        correlationId: row.correlationId,
        causationId: row.causationId ?? envelope.causationId ?? null,
        occurredAt,
        payloadJson: JSON.stringify(payload),
        metadataJson: envelope.metadata
          ? JSON.stringify(envelope.metadata)
          : null,
        orderId: payloadOrderId,
      };
    });
  }
}
