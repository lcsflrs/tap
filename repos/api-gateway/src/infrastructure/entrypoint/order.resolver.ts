import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CreateOrderInput } from '../../application/order/dto/create-order.input';
import { CreatedOrder } from '../../application/order/dto/created-order.model';
import { OrderModel } from '../../application/order/dto/order.model';
import { OrderClient } from '../clients/order.client';

@Resolver()
export class OrderResolver {
  constructor(private readonly orderClient: OrderClient) {}

  @Mutation(() => CreatedOrder, {
    description:
      'Delega a criação do pedido ao serviço order, que publica order.created',
  })
  createOrder(@Args('input') input: CreateOrderInput): Promise<CreatedOrder> {
    return this.orderClient.createOrder(input);
  }

  @Query(() => OrderModel, { description: 'Delega busca de pedido ao order' })
  orderById(@Args('id') id: string): Promise<OrderModel> {
    return this.orderClient.orderById(id);
  }
}
