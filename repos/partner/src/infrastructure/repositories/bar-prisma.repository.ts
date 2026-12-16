import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { Bar } from 'src/domain/model/bar.aggregate';
import { BarRepository } from 'src/domain/repositories/bar.repository';
import { BarMapper } from './bar.mapper';

@Injectable()
export class BarPrismaRepository extends BarRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async save(bar: Bar): Promise<void> {
    await this.txHost.tx.bar.create({ data: BarMapper.toPersistence(bar) });
  }

  async update(bar: Bar): Promise<void> {
    await this.txHost.tx.bar.update({
      where: { id: bar.id.toJSON() },
      data: BarMapper.toUpdatePersistence(bar),
    });
  }

  async findById(id: Id): Promise<Bar | null> {
    const row = await this.txHost.tx.bar.findUnique({
      where: { id: id.toJSON() },
    });
    return row ? BarMapper.toDomain(row) : null;
  }

  async listByOwnerOperationId(ownerOperationId: Id): Promise<Bar[]> {
    const rows = await this.txHost.tx.bar.findMany({
      where: { ownerOperationId: ownerOperationId.toJSON() },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => BarMapper.toDomain(row));
  }
}
