import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CreateOrderCommand } from 'src/application/order/commands/create-order.handler';
import { CreateOrderInput } from '../../application/order/dto/create-order.input';
import { CreatedOrder } from '../../application/order/dto/created-order.model';
import { OrderModel } from '../../application/order/dto/order.model';
import { OrderByIdQuery } from '../../application/order/queries/order-by-id.handler';

@Resolver()
export class OrderResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Mutation(() => CreatedOrder, {
    description: 'Cadastra um pedido e publica order.created',
  })
  createOrder(@Args('input') input: CreateOrderInput): Promise<CreatedOrder> {
    return this.commandBus.execute(new CreateOrderCommand(input));
  }

  @Query(() => OrderModel, { description: 'Busca pedido por ID' })
  orderById(@Args('id') id: string): Promise<OrderModel> {
    return this.queryBus.execute(new OrderByIdQuery(id));
  }
}
