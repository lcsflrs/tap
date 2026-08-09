import { Id } from '@tap/kernel/domain';
import { DomainEvent } from '@tap/kernel/domain';
import type { InventoryConfirmedPayload } from './inventory-confirmed.payload';
import { INVENTORY_CONFIRMED_ROUTING_KEY } from './routing-keys';

export class InventoryConfirmedEvent extends DomainEvent<InventoryConfirmedPayload> {
  static readonly EVENT_TYPE = INVENTORY_CONFIRMED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly reservationId: Id,
    readonly orderId: Id,
  ) {
    super();
  }

  get eventType(): string {
    return InventoryConfirmedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return InventoryConfirmedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'InventoryReservation';
  }

  get aggregateId(): string {
    return this.reservationId.toJSON();
  }

  toPayload(): InventoryConfirmedPayload {
    return {
      reservationId: this.reservationId.toJSON(),
      orderId: this.orderId.toJSON(),
      confirmedAt: this.occurredAt.toISOString(),
    };
  }
}
