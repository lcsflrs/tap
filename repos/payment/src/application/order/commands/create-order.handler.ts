import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { CreateOrderInput } from '../dto/create-order.input';
import { OrderService, type CreatedOrderResult } from '../order.service';

export class CreateOrderCommand implements ICommand {
  constructor(public readonly payload: CreateOrderInput) {}
}

@CommandHandler(CreateOrderCommand)
export class CreateOrderHandler implements ICommandHandler<
  CreateOrderCommand,
  CreatedOrderResult
> {
  constructor(private readonly orderService: OrderService) {}

  execute(command: CreateOrderCommand): Promise<CreatedOrderResult> {
    return this.orderService.createOrder(command.payload);
  }
}
