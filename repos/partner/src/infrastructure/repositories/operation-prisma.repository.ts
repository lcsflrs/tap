import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { Operation } from 'src/domain/model/operation.aggregate';
import { OperationName } from 'src/domain/model/operation-name';
import { OperationRepository } from 'src/domain/repositories/operation.repository';
import { OperationMapper } from './operation.mapper';

@Injectable()
export class OperationPrismaRepository extends OperationRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async save(operation: Operation): Promise<void> {
    await this.txHost.tx.operation.create({
      data: OperationMapper.toPersistence(operation),
    });
  }

  async update(operation: Operation): Promise<void> {
    await this.txHost.tx.operation.update({
      where: { id: operation.id.toJSON() },
      data: OperationMapper.toUpdatePersistence(operation),
    });
  }

  async findById(id: Id): Promise<Operation | null> {
    const row = await this.txHost.tx.operation.findUnique({
      where: { id: id.toJSON() },
    });
    return row ? OperationMapper.toDomain(row) : null;
  }

  async existsByPartnerAndName(
    partnerId: Id,
    name: OperationName,
  ): Promise<boolean> {
    const count = await this.txHost.tx.operation.count({
      where: {
        partnerId: partnerId.toJSON(),
        name: name.toJSON(),
      },
    });
    return count > 0;
  }

  async findByPartnerId(partnerId: Id): Promise<Operation[]> {
    const rows = await this.txHost.tx.operation.findMany({
      where: { partnerId: partnerId.toJSON() },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => OperationMapper.toDomain(row));
  }
}
