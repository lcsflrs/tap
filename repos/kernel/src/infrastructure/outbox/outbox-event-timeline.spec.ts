import { describe, it, expect, jest } from 'bun:test';
import { OutboxEventTimeline } from './outbox-event-timeline';

function makePrisma(rows: unknown[]) {
  return { messageOutbox: { findMany: jest.fn().mockResolvedValue(rows) } };
}

describe('OutboxEventTimeline', () => {
  it('consulta o outbox pelo correlationId em ordem cronológica', async () => {
    const prisma = makePrisma([]);
    const timeline = new OutboxEventTimeline(prisma);

    await timeline.byCorrelationId('corr-1');

    expect(prisma.messageOutbox.findMany).toHaveBeenCalledWith({
      where: { correlationId: 'corr-1' },
      orderBy: { createdAt: 'asc' },
    });
  });

  it('mapeia o envelope publicado para EventLogEntry', async () => {
    const prisma = makePrisma([
      {
        id: 'row-1',
        routingKey: 'order.created',
        correlationId: 'corr-1',
        causationId: 'cause-1',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        envelope: {
          eventId: 'evt-1',
          eventType: 'order.created',
          eventVersion: 2,
          producer: 'order-service',
          occurredAt: '2026-01-02T00:00:00.000Z',
          payload: { orderId: 'ord-1', total: 1000 },
          metadata: { traceId: 't-1' },
        },
      },
    ]);

    const [entry] = await new OutboxEventTimeline(prisma).byCorrelationId(
      'corr-1',
    );

    expect(entry).toEqual({
      eventId: 'evt-1',
      eventType: 'order.created',
      eventVersion: 2,
      producer: 'order-service',
      correlationId: 'corr-1',
      causationId: 'cause-1',
      occurredAt: new Date('2026-01-02T00:00:00.000Z'),
      payloadJson: JSON.stringify({ orderId: 'ord-1', total: 1000 }),
      metadataJson: JSON.stringify({ traceId: 't-1' }),
      orderId: 'ord-1',
    });
  });

  it('usa os dados da linha quando o envelope vem incompleto', async () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const prisma = makePrisma([
      {
        id: 'row-1',
        routingKey: 'payment.approved',
        correlationId: 'corr-1',
        causationId: null,
        createdAt,
        envelope: { causationId: 'env-cause', payload: { orderId: 42 } },
      },
    ]);

    const [entry] = await new OutboxEventTimeline(prisma).byCorrelationId(
      'corr-1',
    );

    expect(entry).toEqual({
      eventId: 'row-1',
      eventType: 'payment.approved',
      eventVersion: 1,
      producer: 'unknown',
      correlationId: 'corr-1',
      causationId: 'env-cause',
      occurredAt: createdAt,
      payloadJson: JSON.stringify({ orderId: 42 }),
      metadataJson: null,
      orderId: null,
    });
  });
});
