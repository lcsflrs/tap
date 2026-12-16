import { Args, Query, Resolver } from '@nestjs/graphql';
import { EventLogEntry } from '../../application/event-log/dto/event-log-entry.model';
import { PrismaClient } from '../../../generated/prisma/client';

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

@Resolver()
export class EventTimelineResolver {
  constructor(private readonly prisma: PrismaClient) {}

  @Query(() => [EventLogEntry], {
    description:
      'Lista eventos do fluxo em ordem cronológica a partir do outbox (correlationId)',
  })
  async eventTimeline(
    @Args('correlationId') correlationId: string,
  ): Promise<EventLogEntry[]> {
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
