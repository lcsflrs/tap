import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { EventLogEntry } from '@tap/kernel/application';
import { OutboxEventTimeline } from '@tap/kernel/infrastructure';

export class EventTimelineQuery implements IQuery {
  constructor(public readonly correlationId: string) {}
}

@QueryHandler(EventTimelineQuery)
export class EventTimelineHandler implements IQueryHandler<
  EventTimelineQuery,
  EventLogEntry[]
> {
  constructor(private readonly timeline: OutboxEventTimeline) {}

  execute(query: EventTimelineQuery): Promise<EventLogEntry[]> {
    return this.timeline.byCorrelationId(query.correlationId);
  }
}
