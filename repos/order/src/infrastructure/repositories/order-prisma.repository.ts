import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { Order } from 'src/domain/model/order.aggregate';
import {
  IdempotentOrderLookup,
  OrderConcurrencyError,
  OrderCreationMeta,
  OrderRepository,
} from 'src/domain/repositories/order.repository';
import { OrderMapper } from './order.mapper';

@Injectable()
export class OrderPrismaRepository extends OrderRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async save(
    order: Order,
    meta: OrderCreationMeta,
  ): Promise<{ createdAt: Date }> {
    const created = await this.txHost.tx.order.create({
      data: {
        ...OrderMapper.toPersistence(order),
        correlationId: meta.correlationId,
        idempotencyKey: meta.idempotencyKey ?? null,
        requestHash: meta.requestHash ?? null,
      },
    });
    order.markPersisted(created.version);
    return { createdAt: created.createdAt };
  }

  async update(order: Order): Promise<void> {
    const expectedVersion = order.version;
    const { count } = await this.txHost.tx.order.updateMany({
      where: { id: order.id.toJSON(), version: expectedVersion },
      data: {
        ...OrderMapper.toUpdatePersistence(order),
        version: { increment: 1 },
      },
    });
    if (count === 0) {
      throw new OrderConcurrencyError(order.id.toJSON(), expectedVersion);
    }
    order.markPersisted(expectedVersion + 1);
  }

  async findByIdempotencyKey(
    customerId: string,
    idempotencyKey: string,
  ): Promise<IdempotentOrderLookup | null> {
    const row = await this.txHost.tx.order.findUnique({
      where: { customerId_idempotencyKey: { customerId, idempotencyKey } },
      include: { items: true },
    });
    if (!row) return null;
    return {
      order: OrderMapper.toDomain(row),
      correlationId: row.correlationId,
      requestHash: row.requestHash,
    };
  }

  async findById(id: Id): Promise<Order | null> {
    const row = await this.txHost.tx.order.findUnique({
      where: { id: id.toJSON() },
      include: { items: true },
    });
    return row ? OrderMapper.toDomain(row) : null;
  }
}
