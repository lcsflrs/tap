import { Module } from '@nestjs/common';
import { ClientsModule } from '../clients/clients.module';
import { EventTimelineResolver } from './event-timeline.resolver';
import { OrderResolver } from './order.resolver';

@Module({
  imports: [ClientsModule],
  providers: [EventTimelineResolver, OrderResolver],
})
export class EntrypointModule {}
