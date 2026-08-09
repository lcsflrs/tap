import { Cents } from '@tap/kernel/domain';
import { Id } from '@tap/kernel/domain';
import { OrderItem } from '../model/order-item.entity';
import { OrderStatus } from '../model/order-status.enum';
import { DomainEvent } from '@tap/kernel/domain';
import {
  OrderCreatedItemPayload,
  OrderCreatedPayload,
} from './order-created.payload';
import { ORDER_CREATED_ROUTING_KEY } from './routing-keys';

/** Evento de domínio emitido quando um `Order` é criado. */
export class OrderCreatedEvent extends DomainEvent<OrderCreatedPayload> {
  static readonly EVENT_TYPE = ORDER_CREATED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly orderId: Id,
    readonly customerId: Id,
    readonly shopId: Id,
    readonly items: readonly OrderItem[],
    readonly totalInCents: Cents,
    readonly installments: number,
    readonly status: OrderStatus,
  ) {
    super();
  }

  get eventType(): string {
    return OrderCreatedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return OrderCreatedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Order';
  }

  get aggregateId(): string {
    return this.orderId.toJSON();
  }

  toPayload(): OrderCreatedPayload {
    const shopIdNumber = Number.parseInt(this.shopId.toJSON(), 10);
    const customerIdNumber = Number.parseInt(this.customerId.toJSON(), 10);

    const items: OrderCreatedItemPayload[] = this.items.map((item) => {
      const json = item.toJSON();
      return {
        shopProduct: {
          id: json.productId,
          name: json.productName,
          shopId: shopIdNumber,
          priceInCents: json.unitPriceInCents,
        },
        quantity: json.quantity,
        productPriceInCents: json.unitPriceInCents,
      };
    });

    return {
      orderId: this.orderId.toJSON(),
      customerId: customerIdNumber,
      shopId: shopIdNumber,
      installments: this.installments,
      status: this.status,
      items,
      totalInCents: this.totalInCents.value,
      createdAt: this.occurredAt.toISOString(),
    };
  }
}
