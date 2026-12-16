import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { EventLogModule } from '../../application/event-log/event-log.module';
import { OrderModule } from '../../application/order/order.module';
import { OrderPrismaModule } from '../prisma/prisma-kernel.module';
import { EventTimelineResolver } from './event-timeline.resolver';
import { OrderGrpcController } from './order.grpc-controller';
import { OrderResolver } from './order.resolver';

@Module({
  imports: [OrderPrismaModule, CqrsModule, OrderModule, EventLogModule],
  controllers: [OrderGrpcController],
  providers: [EventTimelineResolver, OrderResolver],
})
export class EntrypointModule {}
