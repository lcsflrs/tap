import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { ProcessedInboundEventRepository } from 'src/domain/processed-inbound/processed-inbound-event.repository';
import { InfrastructureModule } from 'src/infrastructure/infrastructure.module';
import { PrismaProcessedInboundEventRepository } from 'src/infrastructure/processed-inbound/prisma-processed-inbound-event.repository';
import { DomainEventPublisher } from '../@shared/domain-event.publisher';
import { OrderInventoryConfirmationRequestedConsumer } from '../order/order-inventory-confirmation-requested.consumer';
import { OrderInventoryReleaseRequestedConsumer } from '../order/order-inventory-release-requested.consumer';
import { OrderInventoryReservationRequestedConsumer } from '../order/order-inventory-reservation-requested.consumer';
import { ConfirmInventoryHandler } from './commands/confirm-inventory.handler';
import { ReleaseInventoryHandler } from './commands/release-inventory.handler';
import { ReserveInventoryHandler } from './commands/reserve-inventory.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [
    ReserveInventoryHandler,
    ConfirmInventoryHandler,
    ReleaseInventoryHandler,
    DomainEventPublisher,
    PrismaProcessedInboundEventRepository,
    {
      provide: ProcessedInboundEventRepository,
      useExisting: PrismaProcessedInboundEventRepository,
    },
    OrderInventoryReservationRequestedConsumer,
    OrderInventoryConfirmationRequestedConsumer,
    OrderInventoryReleaseRequestedConsumer,
  ],
  exports: [ReserveInventoryHandler],
})
export class InventoryModule {}
