import { DomainEvent } from '@tap/kernel/domain';
import { ORDER_INVENTORY_RELEASE_REQUESTED_ROUTING_KEY } from './routing-keys';
import type { SagaCommandPayload } from './saga-command.payload';

export class OrderInventoryReleaseRequestedEvent extends DomainEvent<SagaCommandPayload> {
  static readonly EVENT_TYPE = ORDER_INVENTORY_RELEASE_REQUESTED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(readonly payload: SagaCommandPayload) {
    super();
  }

  get eventType(): string {
    return OrderInventoryReleaseRequestedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return OrderInventoryReleaseRequestedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Order';
  }

  get aggregateId(): string {
    return this.payload.orderId;
  }

  toPayload(): SagaCommandPayload {
    return this.payload;
  }
}
