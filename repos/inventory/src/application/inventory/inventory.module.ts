import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { InfrastructureModule } from 'src/infrastructure/infrastructure.module';
import { DomainEventPublisher } from '../@shared/domain-event.publisher';
import { OrderCreatedConsumer } from '../order/order-created.consumer';
import { ReserveInventoryHandler } from './commands/reserve-inventory.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [
    ReserveInventoryHandler,
    DomainEventPublisher,
    OrderCreatedConsumer,
  ],
  exports: [ReserveInventoryHandler],
})
export class InventoryModule {}
