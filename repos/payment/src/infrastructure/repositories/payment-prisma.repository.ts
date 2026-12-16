import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { Payment } from 'src/domain/model/payment.aggregate';
import { PaymentRepository } from 'src/domain/repositories/payment.repository';
import { PaymentMapper } from './payment.mapper';

@Injectable()
export class PaymentPrismaRepository extends PaymentRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async save(payment: Payment): Promise<{ createdAt: Date }> {
    const created = await this.txHost.tx.payment.create({
      data: PaymentMapper.toPersistence(payment),
    });
    return { createdAt: created.createdAt };
  }

  async update(payment: Payment): Promise<{ updatedAt: Date }> {
    const updated = await this.txHost.tx.payment.update({
      where: { id: payment.id.toJSON() },
      data: PaymentMapper.toUpdatePersistence(payment),
    });
    return { updatedAt: updated.updatedAt };
  }

  async findByOrderId(orderId: Id): Promise<Payment | null> {
    const row = await this.txHost.tx.payment.findUnique({
      where: { orderId: orderId.toJSON() },
    });
    return row ? PaymentMapper.toDomain(row) : null;
  }
}
