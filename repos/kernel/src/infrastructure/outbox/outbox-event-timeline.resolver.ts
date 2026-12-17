import { Args, Query, Resolver } from '@nestjs/graphql';
import { EventLogEntry } from '../../application/@shared/event-log-entry.model';
import { OutboxEventTimeline } from './outbox-event-timeline';

/**
 * Query `eventTimeline` para serviços sem CQRS no read-path (payment,
 * inventory). Registre junto com `OutboxEventTimeline` nos `providers` do
 * módulo de entrypoint. O order mantém resolver próprio, via `QueryBus`.
 */
@Resolver()
export class OutboxEventTimelineResolver {
  constructor(private readonly timeline: OutboxEventTimeline) {}

  @Query(() => [EventLogEntry], {
    description:
      'Lista eventos do fluxo em ordem cronológica a partir do outbox (correlationId)',
  })
  eventTimeline(
    @Args('correlationId') correlationId: string,
  ): Promise<EventLogEntry[]> {
    return this.timeline.byCorrelationId(correlationId);
  }
}
