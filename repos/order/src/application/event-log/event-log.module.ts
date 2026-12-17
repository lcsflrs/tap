import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { OutboxEventTimeline } from '@tap/kernel/infrastructure';
import { InfrastructureModule } from '../../infrastructure/infrastructure.module';
import { EventTimelineHandler } from './queries/event-timeline.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [EventTimelineHandler, OutboxEventTimeline],
})
export class EventLogModule {}
