import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { InfrastructureModule } from 'src/infrastructure/infrastructure.module';
import { DomainEventPublisher } from '../@shared/domain-event.publisher';
import { ConfirmPaymentHandler } from '../inventory/commands/confirm-payment.handler';
import { RefundPaymentHandler } from '../inventory/commands/refund-payment.handler';
import { InventoryFailedConsumer } from '../inventory/inventory-failed.consumer';
import { InventoryReservedConsumer } from '../inventory/inventory-reserved.consumer';
import { OrderCreatedConsumer } from '../order/order-created.consumer';
import { ApprovePaymentHandler } from './commands/approve-payment.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [
    DomainEventPublisher,
    ApprovePaymentHandler,
    ConfirmPaymentHandler,
    RefundPaymentHandler,
    OrderCreatedConsumer,
    InventoryReservedConsumer,
    InventoryFailedConsumer,
  ],
  exports: [ApprovePaymentHandler],
})
export class PaymentModule {}
