import { CommandBus } from '@nestjs/cqrs';
import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { CreateOrderCommand } from 'src/application/order/commands/create-order.handler';
import { CreateOrderInput } from '../../application/order/dto/create-order.input';
import { CreatedOrder } from '../../application/order/dto/created-order.model';

@Resolver()
export class OrderResolver {
  constructor(private readonly commandBus: CommandBus) {}

  @Mutation(() => CreatedOrder, {
    description: 'Cadastra um pedido e publica order.created',
  })
  createOrder(@Args('input') input: CreateOrderInput): Promise<CreatedOrder> {
    return this.commandBus.execute(new CreateOrderCommand(input));
  }
}
