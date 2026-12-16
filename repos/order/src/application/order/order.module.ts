import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { InfrastructureModule } from '../../infrastructure/infrastructure.module';
import { DomainEventPublisher } from '@tap/kernel/application';
import { CreateOrderHandler } from './commands/create-order.handler';
import { OrderByIdHandler } from './queries/order-by-id.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [CreateOrderHandler, OrderByIdHandler, DomainEventPublisher],
  exports: [CreateOrderHandler],
})
export class OrderModule {}
