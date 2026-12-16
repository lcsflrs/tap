import { describe, it, expect } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { INVENTORY_CONFIRMED_ROUTING_KEY } from '../events/routing-keys';
import { InventoryReservationItem } from './inventory-reservation-item.entity';
import { InventoryReservationStatus } from './inventory-reservation-status.enum';
import { InventoryReservation } from './inventory-reservation.aggregate';

const ORDER_ID = 'order-1';
const RESERVATION_ID = Id.generate();

function makeItems(): InventoryReservationItem[] {
  return [
    InventoryReservationItem.create(
      RESERVATION_ID,
      new Id('product-1'),
      'Produto',
      2,
    ),
  ];
}

function reserved(): InventoryReservation {
  const r = InventoryReservation.reserve(
    RESERVATION_ID,
    new Id(ORDER_ID),
    makeItems(),
  );
  r.pullDomainEvents();
  return r;
}

describe('InventoryReservation aggregate — two-phase', () => {
  it('confirm em RESERVED emite inventory.confirmed', () => {
    const reservation = reserved();
    reservation.confirm();
    const events = reservation.pullDomainEvents();

    expect(reservation.status).toBe(InventoryReservationStatus.CONFIRMED);
    expect(events.map((e) => e.eventType)).toEqual([
      INVENTORY_CONFIRMED_ROUTING_KEY,
    ]);
  });

  it('confirm é idempotente quando já CONFIRMED', () => {
    const reservation = reserved();
    reservation.confirm();
    reservation.pullDomainEvents();
    reservation.confirm();

    expect(reservation.pullDomainEvents()).toHaveLength(0);
  });

  it('release em RESERVED emite inventory.released', () => {
    const reservation = reserved();
    reservation.release('compensation');
    const events = reservation.pullDomainEvents();

    expect(reservation.status).toBe(InventoryReservationStatus.RELEASED);
    expect(events[0].eventType).toBe('inventory.released');
  });

  it('release é idempotente quando já RELEASED', () => {
    const reservation = reserved();
    reservation.release();
    reservation.pullDomainEvents();
    reservation.release();

    expect(reservation.pullDomainEvents()).toHaveLength(0);
  });

  it('confirm em FAILED lança erro', () => {
    const failed = InventoryReservation.fail(
      RESERVATION_ID,
      new Id(ORDER_ID),
      makeItems(),
      'no stock',
    );
    failed.pullDomainEvents();

    expect(() => failed.confirm()).toThrow(/Cannot confirm/);
  });
});
