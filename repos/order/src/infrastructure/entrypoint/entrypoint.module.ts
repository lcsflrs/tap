import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { OrderModule } from '../../application/order/order.module';
import { PrismaModule } from '../prisma/prisma.module';
import { EventTimelineResolver } from './event-timeline.resolver';
import { OrderResolver } from './order.resolver';

@Module({
  imports: [PrismaModule, CqrsModule, OrderModule],
  providers: [EventTimelineResolver, OrderResolver],
})
export class EntrypointModule {}
