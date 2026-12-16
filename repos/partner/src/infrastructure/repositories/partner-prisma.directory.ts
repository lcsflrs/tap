import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { PartnerDirectory } from 'src/domain/repositories/partner-directory';

@Injectable()
export class PartnerPrismaDirectory extends PartnerDirectory {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async exists(partnerId: Id): Promise<boolean> {
    const row = await this.txHost.tx.partner.findUnique({
      where: { id: partnerId.toJSON() },
      select: { id: true },
    });
    return row !== null;
  }
}
