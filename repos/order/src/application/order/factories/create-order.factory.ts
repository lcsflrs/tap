import { randomUUID } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { Cents } from '@tap/kernel/domain';
import { Id } from '@tap/kernel/domain';
import { Order } from 'src/domain/model/order.aggregate';
import { OrderItem } from 'src/domain/model/order-item.entity';
import { CreateOrderInput } from '../dto/create-order.input';

export function validateCreateOrderInput(input: CreateOrderInput): void {
  const installments = input.installments;
  if (![1, 2, 3].includes(installments)) {
    throw new BadRequestException('installments must be 1, 2, or 3');
  }
  if (!input.items?.length) {
    throw new BadRequestException('items must not be empty');
  }
  for (const item of input.items) {
    if (item.quantity <= 0) {
      throw new BadRequestException('each item quantity must be > 0');
    }
    if (item.shopProduct.shopId !== input.shopId) {
      throw new BadRequestException(
        'each item shopProduct.shopId must match order shopId',
      );
    }
  }
}

/** Monta o agregado `Order` a partir do input GraphQL (id do pedido = UUID novo). */
export function buildOrderFromCreateInput(input: CreateOrderInput): Order {
  validateCreateOrderInput(input);
  const orderId = new Id(randomUUID());
  const items = input.items.map((row) =>
    OrderItem.create(
      orderId,
      new Id(row.shopProduct.id),
      row.shopProduct.name,
      row.quantity,
      Cents.create(row.productPriceInCents),
    ),
  );
  try {
    return Order.create(
      orderId,
      new Id(String(input.customerId)),
      new Id(String(input.shopId)),
      items,
      input.installments,
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Invalid order';
    throw new BadRequestException(message);
  }
}
