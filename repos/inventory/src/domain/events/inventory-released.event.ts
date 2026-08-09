import { Id } from '@tap/kernel/domain';
import { DomainEvent } from '@tap/kernel/domain';
import type { InventoryReleasedPayload } from './inventory-released.payload';
import { INVENTORY_RELEASED_ROUTING_KEY } from './routing-keys';

export class InventoryReleasedEvent extends DomainEvent<InventoryReleasedPayload> {
  static readonly EVENT_TYPE = INVENTORY_RELEASED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly reservationId: Id,
    readonly orderId: Id,
    readonly reason?: string,
  ) {
    super();
  }

  get eventType(): string {
    return InventoryReleasedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return InventoryReleasedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'InventoryReservation';
  }

  get aggregateId(): string {
    return this.reservationId.toJSON();
  }

  toPayload(): InventoryReleasedPayload {
    return {
      reservationId: this.reservationId.toJSON(),
      orderId: this.orderId.toJSON(),
      reason: this.reason,
      releasedAt: this.occurredAt.toISOString(),
    };
  }
}
