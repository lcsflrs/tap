import { Id } from '@tap/kernel/domain';
import { DomainEvent } from '@tap/kernel/domain';
import { InventoryFailedPayload } from './inventory-failed.payload';
import { INVENTORY_FAILED_ROUTING_KEY } from './routing-keys';

/** Evento de domínio emitido quando a reserva de itens falha. */
export class InventoryFailedEvent extends DomainEvent<InventoryFailedPayload> {
  static readonly EVENT_TYPE = INVENTORY_FAILED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly reservationId: Id,
    readonly orderId: Id,
    readonly reason: string,
  ) {
    super();
  }

  get eventType(): string {
    return InventoryFailedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return InventoryFailedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'InventoryReservation';
  }

  get aggregateId(): string {
    return this.reservationId.toJSON();
  }

  toPayload(): InventoryFailedPayload {
    return {
      reservationId: this.reservationId.toJSON(),
      orderId: this.orderId.toJSON(),
      reason: this.reason,
      failedAt: this.occurredAt.toISOString(),
    };
  }
}
