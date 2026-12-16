import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { EventLogEntry } from '../dto/event-log-entry.model';
import { PrismaClient } from '../../../../generated/prisma/client';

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

export class EventTimelineQuery implements IQuery {
  constructor(public readonly correlationId: string) {}
}

@QueryHandler(EventTimelineQuery)
export class EventTimelineHandler implements IQueryHandler<
  EventTimelineQuery,
  EventLogEntry[]
> {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(query: EventTimelineQuery): Promise<EventLogEntry[]> {
    const rows = await this.prisma.messageOutbox.findMany({
      where: { correlationId: query.correlationId },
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
