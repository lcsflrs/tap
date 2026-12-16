import { Args, Query, Resolver } from '@nestjs/graphql';
import { EventLogEntry } from '../../application/event-log/dto/event-log-entry.model';
import { OrderClient } from '../clients/order.client';

@Resolver()
export class EventTimelineResolver {
  constructor(private readonly orderClient: OrderClient) {}

  @Query(() => [EventLogEntry], {
    description:
      'Lista eventos do fluxo em ordem cronológica, delegando ao serviço order',
  })
  eventTimeline(
    @Args('correlationId') correlationId: string,
  ): Promise<EventLogEntry[]> {
    return this.orderClient.eventTimeline(correlationId);
  }
}
