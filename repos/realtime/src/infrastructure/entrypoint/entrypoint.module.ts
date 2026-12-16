import { Module } from '@nestjs/common';
import { EventStreamModule } from '../../application/event-stream/event-stream.module';
import { ServicesHealthModule } from '../../application/services-health/services-health.module';
import { DomainEventResolver } from './domain-event.resolver';
import { ServicesHealthResolver } from './services-health.resolver';

@Module({
  imports: [EventStreamModule, ServicesHealthModule],
  providers: [DomainEventResolver, ServicesHealthResolver],
})
export class EntrypointModule {}
