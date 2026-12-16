import { Field, Int, ObjectType } from '@nestjs/graphql';
import { OrderStatus } from 'src/domain/model/order-status.enum';

@ObjectType()
export class CreatedOrder {
  @Field()
  id: string;

  @Field(() => OrderStatus)
  status: OrderStatus;

  @Field(() => Int)
  totalInCents: number;

  @Field({
    description: 'Identificador do fluxo para rastrear eventos relacionados',
  })
  correlationId: string;
}
