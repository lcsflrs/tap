import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { Order } from 'src/domain/model/order.aggregate';
import { OrderRepository } from 'src/domain/repositories/order.repository';
import { OrderMapper } from './order.mapper';

@Injectable()
export class OrderPrismaRepository extends OrderRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async save(order: Order): Promise<{ createdAt: Date }> {
    const created = await this.txHost.tx.order.create({
      data: OrderMapper.toPersistence(order),
    });
    return { createdAt: created.createdAt };
  }

  async update(order: Order): Promise<void> {
    await this.txHost.tx.order.update({
      where: { id: order.id.toJSON() },
      data: OrderMapper.toUpdatePersistence(order),
    });
  }

  async findById(id: Id): Promise<Order | null> {
    const row = await this.txHost.tx.order.findUnique({
      where: { id: id.toJSON() },
      include: { items: true },
    });
    return row ? OrderMapper.toDomain(row) : null;
  }
}
