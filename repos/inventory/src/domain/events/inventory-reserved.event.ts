import { Id } from '@tap/kernel/domain';
import { InventoryReservationItem } from '../model/inventory-reservation-item.entity';
import { DomainEvent } from '@tap/kernel/domain';
import {
  InventoryReservedItemPayload,
  InventoryReservedPayload,
} from './inventory-reserved.payload';
import { INVENTORY_RESERVED_ROUTING_KEY } from './routing-keys';

/** Evento de domínio emitido quando itens são reservados com sucesso. */
export class InventoryReservedEvent extends DomainEvent<InventoryReservedPayload> {
  static readonly EVENT_TYPE = INVENTORY_RESERVED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly reservationId: Id,
    readonly orderId: Id,
    readonly items: readonly InventoryReservationItem[],
  ) {
    super();
  }

  get eventType(): string {
    return InventoryReservedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return InventoryReservedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'InventoryReservation';
  }

  get aggregateId(): string {
    return this.reservationId.toJSON();
  }

  toPayload(): InventoryReservedPayload {
    const items: InventoryReservedItemPayload[] = this.items.map((item) => {
      const json = item.toJSON();
      return {
        productId: json.productId,
        productName: json.productName,
        quantity: json.quantity,
      };
    });
    return {
      reservationId: this.reservationId.toJSON(),
      orderId: this.orderId.toJSON(),
      items,
      reservedAt: this.occurredAt.toISOString(),
    };
  }
}
