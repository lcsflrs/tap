import { DomainEvent } from '@tap/kernel/domain';
import type { OrderCompletedPayload } from './order-completed.payload';
import { ORDER_COMPLETED_ROUTING_KEY } from './routing-keys';

export class OrderCompletedEvent extends DomainEvent<OrderCompletedPayload> {
  static readonly EVENT_TYPE = ORDER_COMPLETED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(readonly payload: OrderCompletedPayload) {
    super();
  }

  get eventType(): string {
    return OrderCompletedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return OrderCompletedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Order';
  }

  get aggregateId(): string {
    return this.payload.orderId;
  }

  toPayload(): OrderCompletedPayload {
    return this.payload;
  }
}
