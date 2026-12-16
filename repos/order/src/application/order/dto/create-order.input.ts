import { Field, InputType, Int } from '@nestjs/graphql';

@InputType()
export class ShopProductInput {
  @Field()
  id: string;

  @Field()
  name: string;

  @Field(() => Int)
  shopId: number;

  @Field(() => Int)
  priceInCents: number;
}

@InputType()
export class OrderItemInput {
  @Field(() => ShopProductInput)
  shopProduct: ShopProductInput;

  @Field(() => Int)
  quantity: number;

  @Field(() => Int)
  productPriceInCents: number;
}

@InputType()
export class CreateOrderInput {
  @Field(() => Int)
  customerId: number;

  @Field(() => Int)
  shopId: number;

  @Field(() => [OrderItemInput])
  items: OrderItemInput[];

  @Field(() => Int)
  installments: number;

  @Field({
    nullable: true,
    description:
      'Chave de idempotência gerada pelo cliente (UUID). Repetir a chave devolve o mesmo pedido.',
  })
  idempotencyKey?: string;
}
