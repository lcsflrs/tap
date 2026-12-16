import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { PartnerSellerRepository } from 'src/domain/repositories/partner-seller.repository';

@Injectable()
export class PartnerSellerPrismaRepository extends PartnerSellerRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async saveConfirmed(
    partnerId: Id,
    sellerId: Id,
    confirmationId: Id,
  ): Promise<void> {
    // ON CONFLICT preserva a confirmação original também em retries concorrentes.
    await this.txHost.tx.partnerSeller.createMany({
      data: {
        partnerId: partnerId.toJSON(),
        sellerId: sellerId.toJSON(),
        confirmationId: confirmationId.toJSON(),
      },
      skipDuplicates: true,
    });
  }
}
