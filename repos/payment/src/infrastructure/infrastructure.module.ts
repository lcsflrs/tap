import { Module } from '@nestjs/common';
import {
  DomainEventStore,
  Outbox,
  ProcessedInboundEventRepository,
} from '@tap/kernel/domain';
import {
  DOMAIN_EVENT_DELEGATE,
  OutboxModule,
  PrismaDomainEventStore,
  PrismaOutbox,
  PrismaProcessedInboundEventRepository,
  RabbitmqModule,
} from '@tap/kernel/infrastructure';
import { PaymentRepository } from 'src/domain/repositories/payment.repository';
import { PaymentPrismaRepository } from './repositories/payment-prisma.repository';
import { PaymentPrismaModule } from './prisma/prisma-kernel.module';

@Module({
  imports: [PaymentPrismaModule, RabbitmqModule, OutboxModule],
  providers: [
    { provide: DOMAIN_EVENT_DELEGATE, useValue: 'paymentDomainEvent' },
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
    PaymentPrismaModule,
    RabbitmqModule,
    PaymentRepository,
    DomainEventStore,
    Outbox,
    ProcessedInboundEventRepository,
  ],
})
export class InfrastructureModule {}
