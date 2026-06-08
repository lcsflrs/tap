import { Module } from '@nestjs/common';
import { DomainEventStore } from 'src/domain/events/domain-event.store';
import { Outbox } from 'src/domain/outbox/outbox';
import { PaymentRepository } from 'src/domain/repositories/payment.repository';
import { PrismaDomainEventStore } from './events/prisma-domain-event.store';
import { OutboxModule } from './outbox/outbox.module';
import { PrismaOutbox } from './outbox/prisma-outbox';
import { PrismaModule } from './prisma/prisma.module';
import { RabbitmqModule } from './rabbitmq/rabbitmq.module';
import { ProcessedInboundEventRepository } from '../domain/processed-inbound/processed-inbound-event.repository';
import { PrismaProcessedInboundEventRepository } from './processed-inbound/prisma-processed-inbound-event.repository';
import { PaymentPrismaRepository } from './repositories/payment-prisma.repository';

@Module({
  imports: [PrismaModule, RabbitmqModule, OutboxModule],
  providers: [
    PaymentPrismaRepository,
    PrismaDomainEventStore,
    PrismaOutbox,
    PrismaProcessedInboundEventRepository,
    { provide: PaymentRepository, useExisting: PaymentPrismaRepository },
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
    PaymentRepository,
    DomainEventStore,
    Outbox,
    ProcessedInboundEventRepository,
  ],
})
export class InfrastructureModule {}
