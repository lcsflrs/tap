import { AggregateRoot } from '@tap/kernel/domain';
import { Id } from '@tap/kernel/domain';
import { ToJSON } from '@tap/kernel/domain';
import { DomainEvent } from '@tap/kernel/domain';
import { InventoryConfirmedEvent } from '../events/inventory-confirmed.event';
import { InventoryFailedEvent } from '../events/inventory-failed.event';
import { InventoryReleasedEvent } from '../events/inventory-released.event';
import { InventoryReservedEvent } from '../events/inventory-reserved.event';
import { InventoryReservationItem } from './inventory-reservation-item.entity';
import { InventoryReservationStatus } from './inventory-reservation-status.enum';

export class InventoryReservation extends AggregateRoot {
  constructor(
    id: Id,
    private readonly _orderId: Id,
    private readonly _items: InventoryReservationItem[],
    private _status: InventoryReservationStatus,
    private _failureReason: string | null,
  ) {
    super(id);
  }

  static reserve(
    id: Id,
    orderId: Id,
    items: InventoryReservationItem[],
  ): InventoryReservation {
    if (items.length === 0) {
      throw new Error('Reservation items cannot be empty');
    }
    const reservation = new InventoryReservation(
      id,
      orderId,
      items,
      InventoryReservationStatus.RESERVED,
      null,
    );
    reservation.apply(new InventoryReservedEvent(id, orderId, items));
    return reservation;
  }

  static fail(
    id: Id,
    orderId: Id,
    items: InventoryReservationItem[],
    reason: string,
  ): InventoryReservation {
    const reservation = new InventoryReservation(
      id,
      orderId,
      items,
      InventoryReservationStatus.FAILED,
      reason,
    );
    reservation.apply(new InventoryFailedEvent(id, orderId, reason));
    return reservation;
  }

  static fromJSON(json: ToJSON<InventoryReservation>): InventoryReservation {
    return new InventoryReservation(
      new Id(json.id),
      new Id(json.orderId),
      json.items.map((i) => InventoryReservationItem.fromJSON(i)),
      InventoryReservationStatus[
        json.status as keyof typeof InventoryReservationStatus
      ],
      json.failureReason,
    );
  }

  confirm(): void {
    if (this._status === InventoryReservationStatus.CONFIRMED) return;
    if (this._status !== InventoryReservationStatus.RESERVED) {
      throw new Error(`Cannot confirm reservation with status ${this._status}`);
    }
    this._status = InventoryReservationStatus.CONFIRMED;
    this.apply(new InventoryConfirmedEvent(this.id, this._orderId));
  }

  release(reason?: string): void {
    if (this._status === InventoryReservationStatus.RELEASED) return;
    if (this._status !== InventoryReservationStatus.RESERVED) {
      throw new Error(`Cannot release reservation with status ${this._status}`);
    }
    this._status = InventoryReservationStatus.RELEASED;
    this.apply(new InventoryReleasedEvent(this.id, this._orderId, reason));
  }

  pullDomainEvents(): DomainEvent[] {
    const events = [...this.getUncommittedEvents()] as DomainEvent[];
    this.commit();
    return events;
  }

  get status(): InventoryReservationStatus {
    return this._status;
  }

  get orderId(): Id {
    return this._orderId;
  }

  toJSON() {
    return {
      id: this.id.toJSON(),
      orderId: this._orderId.toJSON(),
      items: this._items.map((i) => i.toJSON()),
      status: this._status,
      failureReason: this._failureReason,
    };
  }
}
