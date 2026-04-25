import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { OrderStatus } from '../../../../generated/prisma/client';

registerEnumType(OrderStatus, { name: 'OrderStatus' });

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
