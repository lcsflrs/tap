import { Module } from '@nestjs/common';
import { DomainEventStore } from 'src/domain/events/domain-event.store';
import { Outbox } from 'src/domain/outbox/outbox';
import { OrderRepository } from 'src/domain/repositories/order.repository';
import { PrismaDomainEventStore } from './events/prisma-domain-event.store';
import { OutboxModule } from './outbox/outbox.module';
import { PrismaOutbox } from './outbox/prisma-outbox';
import { PrismaModule } from './prisma/prisma.module';
import { RabbitmqModule } from './rabbitmq/rabbitmq.module';
import { ProcessedInboundEventRepository } from '../domain/processed-inbound/processed-inbound-event.repository';
import { PrismaProcessedInboundEventRepository } from './processed-inbound/prisma-processed-inbound-event.repository';
import { OrderPrismaRepository } from './repositories/order-prisma.repository';

@Module({
  imports: [PrismaModule, RabbitmqModule, OutboxModule],
  providers: [
    OrderPrismaRepository,
    PrismaDomainEventStore,
    PrismaOutbox,
    PrismaProcessedInboundEventRepository,
    { provide: OrderRepository, useExisting: OrderPrismaRepository },
    { provide: DomainEventStore, useExisting: PrismaDomainEventStore },
    { provide: Outbox, useExisting: PrismaOutbox },
    {
      provide: ProcessedInboundEventRepository,
      useExisting: PrismaProcessedInboundEventRepository,
    },
  ],
  exports: [
    PrismaModule,
    RabbitmqModule,
    OrderRepository,
    DomainEventStore,
    Outbox,
    ProcessedInboundEventRepository,
  ],
})
export class InfrastructureModule {}
