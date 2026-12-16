import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { InventoryReservation } from 'src/domain/model/inventory-reservation.aggregate';
import { InventoryReservationRepository } from 'src/domain/repositories/inventory-reservation.repository';
import { InventoryReservationMapper } from './inventory-reservation.mapper';

@Injectable()
export class InventoryReservationPrismaRepository extends InventoryReservationRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async save(reservation: InventoryReservation): Promise<{ createdAt: Date }> {
    const created = await this.txHost.tx.inventoryReservation.create({
      data: InventoryReservationMapper.toPersistence(reservation),
    });
    return { createdAt: created.createdAt };
  }

  async update(reservation: InventoryReservation): Promise<void> {
    await this.txHost.tx.inventoryReservation.update({
      where: { id: reservation.id.toJSON() },
      data: InventoryReservationMapper.toUpdatePersistence(reservation),
    });
  }

  async findByOrderId(orderId: Id): Promise<InventoryReservation | null> {
    const row = await this.txHost.tx.inventoryReservation.findUnique({
      where: { orderId: orderId.toJSON() },
      include: { items: true },
    });
    return row ? InventoryReservationMapper.toDomain(row) : null;
  }
}
