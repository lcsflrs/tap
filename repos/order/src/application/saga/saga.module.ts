import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { ProcessedInboundEventRepository } from 'src/domain/processed-inbound/processed-inbound-event.repository';
import { InfrastructureModule } from 'src/infrastructure/infrastructure.module';
import { PrismaProcessedInboundEventRepository } from 'src/infrastructure/processed-inbound/prisma-processed-inbound-event.repository';
import { DomainEventPublisher } from '../@shared/domain-event.publisher';
import { AdvanceSagaOnInventoryReservedHandler } from './commands/advance-saga-on-inventory-reserved.handler';
import { AdvanceSagaOnPaymentApprovedHandler } from './commands/advance-saga-on-payment-approved.handler';
import { CompensateOnPaymentFailedHandler } from './commands/compensate-on-payment-failed.handler';
import { CompleteOrderHandler } from './commands/complete-order.handler';
import { FailOrderOnInventoryFailedHandler } from './commands/fail-order-on-inventory-failed.handler';
import { MarkOrderFailedHandler } from './commands/mark-order-failed.handler';
import { StartOrderSagaHandler } from './commands/start-order-saga.handler';
import { InventoryConfirmedSagaConsumer } from './consumers/inventory-confirmed-saga.consumer';
import { InventoryFailedSagaConsumer } from './consumers/inventory-failed-saga.consumer';
import { InventoryReleasedSagaConsumer } from './consumers/inventory-released-saga.consumer';
import { InventoryReservedSagaConsumer } from './consumers/inventory-reserved-saga.consumer';
import { OrderCreatedSagaConsumer } from './consumers/order-created-saga.consumer';
import { PaymentApprovedSagaConsumer } from './consumers/payment-approved-saga.consumer';
import { PaymentFailedSagaConsumer } from './consumers/payment-failed-saga.consumer';

const HANDLERS = [
  StartOrderSagaHandler,
  AdvanceSagaOnInventoryReservedHandler,
  FailOrderOnInventoryFailedHandler,
  AdvanceSagaOnPaymentApprovedHandler,
  CompensateOnPaymentFailedHandler,
  CompleteOrderHandler,
  MarkOrderFailedHandler,
];

const CONSUMERS = [
  OrderCreatedSagaConsumer,
  InventoryReservedSagaConsumer,
  InventoryFailedSagaConsumer,
  PaymentApprovedSagaConsumer,
  PaymentFailedSagaConsumer,
  InventoryConfirmedSagaConsumer,
  InventoryReleasedSagaConsumer,
];

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [
    DomainEventPublisher,
    PrismaProcessedInboundEventRepository,
    {
      provide: ProcessedInboundEventRepository,
      useExisting: PrismaProcessedInboundEventRepository,
    },
    ...HANDLERS,
    ...CONSUMERS,
  ],
})
export class SagaModule {}
