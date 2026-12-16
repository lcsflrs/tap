import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { ProcessedInboundEventRepository } from '@tap/kernel/domain';
import { InfrastructureModule } from 'src/infrastructure/infrastructure.module';
import { PrismaProcessedInboundEventRepository } from '@tap/kernel/infrastructure';
import { DomainEventPublisher } from '@tap/kernel/application';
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
