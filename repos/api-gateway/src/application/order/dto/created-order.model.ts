import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql';

export enum OrderStatus {
  PENDING = 'PENDING',
  PAYMENT_APPROVED = 'PAYMENT_APPROVED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  INVENTORY_RESERVED = 'INVENTORY_RESERVED',
  INVENTORY_FAILED = 'INVENTORY_FAILED',
  SHIPPED = 'SHIPPED',
  SHIPMENT_FAILED = 'SHIPMENT_FAILED',
  CANCELLED = 'CANCELLED',
}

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
