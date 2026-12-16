import { QueryBus } from '@nestjs/cqrs';
import { Args, Query, Resolver } from '@nestjs/graphql';
import { EventTimelineQuery } from 'src/application/event-log/queries/event-timeline.handler';
import { EventLogEntry } from '../../application/event-log/dto/event-log-entry.model';

@Resolver()
export class EventTimelineResolver {
  constructor(private readonly queryBus: QueryBus) {}

  @Query(() => [EventLogEntry], {
    description:
      'Lista eventos do fluxo em ordem cronológica a partir do outbox (correlationId)',
  })
  eventTimeline(
    @Args('correlationId') correlationId: string,
  ): Promise<EventLogEntry[]> {
    return this.queryBus.execute(new EventTimelineQuery(correlationId));
  }
}
