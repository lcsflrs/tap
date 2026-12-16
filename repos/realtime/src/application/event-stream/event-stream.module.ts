import { Module } from '@nestjs/common';
import { DomainEventConsumer } from './domain-event.consumer';
import { EventStreamService } from './event-stream.service';

@Module({
  providers: [EventStreamService, DomainEventConsumer],
  exports: [EventStreamService],
})
export class EventStreamModule {}
