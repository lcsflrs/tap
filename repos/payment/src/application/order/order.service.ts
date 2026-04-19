import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { OrderStatus } from '../../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { RabbitmqService } from '../../infrastructure/rabbitmq/rabbitmq.service';
import type { CreateOrderInput } from './dto/create-order.input';

export const ORDER_CREATED_ROUTING_KEY = 'order.created';

export interface CreatedOrderResult {
  id: string;
  status: OrderStatus;
  totalInCents: number;
}

@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly rabbitmq: RabbitmqService,
  ) {}

  async createOrder(input: CreateOrderInput): Promise<CreatedOrderResult> {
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

    const totalInCents = input.items.reduce(
      (sum, row) => sum + row.productPriceInCents * row.quantity,
      0,
    );

    const order = await this.prisma.client.order.create({
      data: {
        customerId: String(input.customerId),
        shopId: input.shopId,
        installments,
        items: {
          create: input.items.map((row) => ({
            productId: row.shopProduct.id,
            productName: row.shopProduct.name,
            quantity: row.quantity,
            unitPriceInCents: row.productPriceInCents,
          })),
        },
      },
    });

    const message = {
      eventType: ORDER_CREATED_ROUTING_KEY,
      orderId: order.id,
      customerId: input.customerId,
      shopId: input.shopId,
      installments,
      status: order.status,
      items: input.items.map((row) => ({
        shopProduct: row.shopProduct,
        quantity: row.quantity,
        productPriceInCents: row.productPriceInCents,
      })),
      totalInCents,
      createdAt: order.createdAt.toISOString(),
    };

    await this.rabbitmq.publish(ORDER_CREATED_ROUTING_KEY, message);
    this.logger.log(`Order ${order.id} created and event published`);

    return {
      id: order.id,
      status: order.status,
      totalInCents,
    };
  }
}
