import { DomainEvent } from '@tap/kernel/domain';
import type { OrderFailedPayload } from './order-failed.payload';
import { ORDER_FAILED_ROUTING_KEY } from './routing-keys';

export class OrderFailedEvent extends DomainEvent<OrderFailedPayload> {
  static readonly EVENT_TYPE = ORDER_FAILED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(readonly payload: OrderFailedPayload) {
    super();
  }

  get eventType(): string {
    return OrderFailedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return OrderFailedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Order';
  }

  get aggregateId(): string {
    return this.payload.orderId;
  }

  toPayload(): OrderFailedPayload {
    return this.payload;
  }
}
