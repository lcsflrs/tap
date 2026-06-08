import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { ProcessedInboundEventRepository } from 'src/domain/processed-inbound/processed-inbound-event.repository';
import { InfrastructureModule } from 'src/infrastructure/infrastructure.module';
import { PrismaProcessedInboundEventRepository } from 'src/infrastructure/processed-inbound/prisma-processed-inbound-event.repository';
import { DomainEventPublisher } from '../@shared/domain-event.publisher';
import { OrderPaymentRequestedConsumer } from '../order/order-payment-requested.consumer';
import { ApprovePaymentHandler } from './commands/approve-payment.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [
    DomainEventPublisher,
    ApprovePaymentHandler,
    PrismaProcessedInboundEventRepository,
    {
      provide: ProcessedInboundEventRepository,
      useExisting: PrismaProcessedInboundEventRepository,
    },
    OrderPaymentRequestedConsumer,
  ],
  exports: [ApprovePaymentHandler],
})
export class PaymentModule {}
