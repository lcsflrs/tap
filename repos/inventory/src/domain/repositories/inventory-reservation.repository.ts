import { Id } from '@tap/kernel/domain';
import { InventoryReservation } from '../model/inventory-reservation.aggregate';

export abstract class InventoryReservationRepository {
  abstract save(
    reservation: InventoryReservation,
  ): Promise<{ createdAt: Date }>;
  abstract update(reservation: InventoryReservation): Promise<void>;
  abstract findByOrderId(orderId: Id): Promise<InventoryReservation | null>;
}
