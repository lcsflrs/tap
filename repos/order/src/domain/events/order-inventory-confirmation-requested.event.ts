import { DomainEvent } from '@tap/kernel/domain';
import { ORDER_INVENTORY_CONFIRMATION_REQUESTED_ROUTING_KEY } from './routing-keys';
import type { SagaCommandPayload } from './saga-command.payload';

export class OrderInventoryConfirmationRequestedEvent extends DomainEvent<SagaCommandPayload> {
  static readonly EVENT_TYPE =
    ORDER_INVENTORY_CONFIRMATION_REQUESTED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(readonly payload: SagaCommandPayload) {
    super();
  }

  get eventType(): string {
    return OrderInventoryConfirmationRequestedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return OrderInventoryConfirmationRequestedEvent.EVENT_VERSION;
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
