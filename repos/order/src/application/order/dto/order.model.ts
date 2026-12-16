import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { OrderFailurePhase } from 'src/domain/model/order-failure-phase.enum';
import { OrderStatus } from 'src/domain/model/order-status.enum';

registerEnumType(OrderStatus, { name: 'OrderStatus' });
registerEnumType(OrderFailurePhase, { name: 'OrderFailurePhase' });

@ObjectType()
export class OrderModel {
  @Field()
  id: string;

  @Field(() => OrderStatus)
  status: OrderStatus;

  @Field(() => Int)
  totalInCents: number;

  @Field(() => Int)
  installments: number;

  @Field({ nullable: true })
  failureReason?: string | null;

  @Field(() => OrderFailurePhase, { nullable: true })
  failurePhase?: OrderFailurePhase | null;
}
