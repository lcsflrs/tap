import { DefaultPaymentMethod } from 'src/domain/model/default-payment-method.enum';
import { SavedCard } from 'src/domain/model/saved-card';
import { Wallet } from 'src/domain/model/wallet.aggregate';
import type { Prisma } from '../../../generated/prisma/client';
import type { DefaultPaymentMethod as PrismaDefaultPaymentMethod } from '../../../generated/prisma/enums';

export type WalletPersistenceRow = Prisma.CustomerWalletGetPayload<{
  include: { cards: true };
}>;

export class WalletMapper {
  static toDomain(row: WalletPersistenceRow): Wallet {
    return Wallet.fromJSON({
      id: row.id,
      customerId: row.customerId,
      providerCustomerId: row.providerCustomerId,
      defaultPaymentMethod: row.defaultPaymentMethod
        ? (row.defaultPaymentMethod as DefaultPaymentMethod)
        : null,
      defaultCardId: row.defaultCardId,
      cards: row.cards.map((card) => ({
        id: card.id,
        provider: card.provider,
        providerCardId: card.providerCardId,
        cardToken: card.cardToken,
        first4Digits: card.first4Digits,
        last4Digits: card.last4Digits,
        brand: card.brand,
        expirationMonth: card.expirationMonth,
        expirationYear: card.expirationYear,
        holderName: card.holderName,
        authenticated: card.authenticated,
        authenticationAttempts: card.authenticationAttempts,
        blocked: card.blocked,
        authenticationExpiresAt:
          card.authenticationExpiresAt?.toISOString() ?? null,
      })),
    });
  }

  static toWalletPersistence(wallet: Wallet): {
    id: string;
    customerId: number;
    providerCustomerId: string | null;
    defaultPaymentMethod: PrismaDefaultPaymentMethod | null;
    defaultCardId: string | null;
  } {
    const json = wallet.toJSON();
    return {
      id: json.id,
      customerId: json.customerId,
      providerCustomerId: json.providerCustomerId,
      defaultPaymentMethod: json.defaultPaymentMethod
        ? (json.defaultPaymentMethod as PrismaDefaultPaymentMethod)
        : null,
      defaultCardId: json.defaultCardId,
    };
  }

  static toCardPersistence(
    walletId: string,
    card: SavedCard,
  ): Prisma.SavedCardUncheckedCreateInput {
    const json = card.toJSON();
    return {
      id: json.id,
      walletId,
      provider: json.provider,
      providerCardId: json.providerCardId,
      cardToken: json.cardToken,
      first4Digits: json.first4Digits,
      last4Digits: json.last4Digits,
      brand: json.brand,
      expirationMonth: json.expirationMonth,
      expirationYear: json.expirationYear,
      holderName: json.holderName,
      authenticated: json.authenticated,
      authenticationAttempts: json.authenticationAttempts,
      blocked: json.blocked,
      authenticationExpiresAt: json.authenticationExpiresAt
        ? new Date(json.authenticationExpiresAt)
        : null,
    };
  }
}
