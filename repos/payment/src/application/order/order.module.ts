import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { OrderResolver } from '../../infrastructure/entrypoint/order.resolver';
import { CreateOrderHandler } from './commands/create-order.handler';
import { OrderService } from './order.service';

@Module({
  imports: [CqrsModule],
  providers: [OrderService, CreateOrderHandler, OrderResolver],
})
export class OrderModule {}
