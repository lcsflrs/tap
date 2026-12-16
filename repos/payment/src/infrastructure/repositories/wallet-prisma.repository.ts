import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Wallet } from 'src/domain/model/wallet.aggregate';
import { WalletRepository } from 'src/domain/repositories/wallet.repository';
import { WalletMapper } from './wallet.mapper';

@Injectable()
export class WalletPrismaRepository extends WalletRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async findByCustomerId(customerId: number): Promise<Wallet | null> {
    const row = await this.txHost.tx.customerWallet.findUnique({
      where: { customerId },
      include: { cards: true },
    });
    return row ? WalletMapper.toDomain(row) : null;
  }

  async save(wallet: Wallet): Promise<void> {
    const header = WalletMapper.toWalletPersistence(wallet);
    await this.txHost.tx.customerWallet.upsert({
      where: { customerId: header.customerId },
      create: {
        id: header.id,
        customerId: header.customerId,
        providerCustomerId: header.providerCustomerId,
        defaultPaymentMethod: header.defaultPaymentMethod,
        defaultCardId: header.defaultCardId,
      },
      update: {
        providerCustomerId: header.providerCustomerId,
        defaultPaymentMethod: header.defaultPaymentMethod,
        defaultCardId: header.defaultCardId,
      },
    });

    const walletId = header.id;
    for (const card of wallet.cards) {
      const data = WalletMapper.toCardPersistence(walletId, card);
      await this.txHost.tx.savedCard.upsert({
        where: { id: data.id },
        create: data,
        update: {
          cardToken: data.cardToken,
          first4Digits: data.first4Digits,
          last4Digits: data.last4Digits,
          brand: data.brand,
          expirationMonth: data.expirationMonth,
          expirationYear: data.expirationYear,
          holderName: data.holderName,
          authenticated: data.authenticated,
          authenticationAttempts: data.authenticationAttempts,
          blocked: data.blocked,
          authenticationExpiresAt: data.authenticationExpiresAt,
        },
      });
    }
  }
}
