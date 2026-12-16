import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql';

export enum OrderStatus {
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum OrderFailurePhase {
  INVENTORY = 'INVENTORY',
  PAYMENT = 'PAYMENT',
}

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
