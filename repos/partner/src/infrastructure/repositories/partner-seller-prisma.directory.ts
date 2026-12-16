import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { PartnerSellerDirectory } from 'src/domain/repositories/partner-seller-directory';

@Injectable()
export class PartnerSellerPrismaDirectory extends PartnerSellerDirectory {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async contains(partnerId: Id, sellerId: Id): Promise<boolean> {
    const row = await this.txHost.tx.partnerSeller.findUnique({
      where: {
        partnerId_sellerId: {
          partnerId: partnerId.toJSON(),
          sellerId: sellerId.toJSON(),
        },
      },
      select: { sellerId: true },
    });
    return row !== null;
  }
}
