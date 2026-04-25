import { Id } from '../@shared/id';
import { InventoryReservation } from '../model/inventory-reservation.aggregate';

export abstract class InventoryReservationRepository {
  abstract save(reservation: InventoryReservation): Promise<{ createdAt: Date }>;
  abstract findByOrderId(orderId: Id): Promise<InventoryReservation | null>;
}
