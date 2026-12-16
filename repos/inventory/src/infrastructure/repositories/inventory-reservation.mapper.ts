import { InventoryReservationStatus } from 'src/domain/model/inventory-reservation-status.enum';
import { InventoryReservation } from 'src/domain/model/inventory-reservation.aggregate';
import type { Prisma } from '../../../generated/prisma/client';
import type { InventoryReservationStatus as PrismaInventoryReservationStatus } from '../../../generated/prisma/enums';

export type InventoryReservationPersistenceRow =
  Prisma.InventoryReservationGetPayload<{
    include: { items: true };
  }>;

export class InventoryReservationMapper {
  static toPersistence(
    reservation: InventoryReservation,
  ): Prisma.InventoryReservationCreateInput {
    const json = reservation.toJSON();
    return {
      id: json.id,
      orderId: json.orderId,
      status: json.status as PrismaInventoryReservationStatus,
      failureReason: json.failureReason,
      items: {
        create: json.items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
        })),
      },
    };
  }

  static toUpdatePersistence(
    reservation: InventoryReservation,
  ): Prisma.InventoryReservationUpdateInput {
    const json = reservation.toJSON();
    return {
      status: json.status as PrismaInventoryReservationStatus,
      failureReason: json.failureReason,
    };
  }

  static toDomain(
    row: InventoryReservationPersistenceRow,
  ): InventoryReservation {
    return InventoryReservation.fromJSON({
      id: row.id,
      orderId: row.orderId,
      items: row.items.map((item) => ({
        reservationId: item.reservationId,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
      })),
      status: row.status as InventoryReservationStatus,
      failureReason: row.failureReason,
    });
  }
}
