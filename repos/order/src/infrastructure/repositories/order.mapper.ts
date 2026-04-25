import { OrderStatus } from 'src/domain/model/order-status.enum';
import { Order } from 'src/domain/model/order.aggregate';
import type { Prisma } from '../../../generated/prisma/client';
import type { OrderStatus as PrismaOrderStatus } from '../../../generated/prisma/enums';

export type OrderPersistenceRow = Prisma.OrderGetPayload<{
  include: { items: true };
}>;

export class OrderMapper {
  static toPersistence(order: Order): Prisma.OrderCreateInput {
    const json = order.toJSON();
    const shopId = Number.parseInt(json.shopId, 10);
    if (Number.isNaN(shopId)) {
      throw new Error(`Invalid shopId for persistence: ${json.shopId}`);
    }

    return {
      id: json.id,
      customerId: json.customerId,
      shopId,
      installments: json.installments,
      status: json.status as PrismaOrderStatus,
      items: {
        create: json.items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPriceInCents: item.unitPriceInCents,
        })),
      },
    };
  }

  static toDomain(row: OrderPersistenceRow): Order {
    return Order.fromJSON({
      id: row.id,
      customerId: row.customerId,
      shopId: String(row.shopId),
      items: row.items.map((item) => ({
        orderId: item.orderId,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPriceInCents: item.unitPriceInCents,
      })),
      totalInCents: 0,
      status: row.status as OrderStatus,
      installments: row.installments,
    });
  }
}
