import { DefaultPaymentMethod as ProtoMethod } from '@tap/contracts/payment/v1';
import type { CreditCard } from '@tap/contracts/payment/v1';
import { DefaultPaymentMethod } from 'src/domain/model/default-payment-method.enum';
import type { SavedCardSnapshot } from 'src/domain/model/saved-card';
import type { Wallet } from 'src/domain/model/wallet.aggregate';

export function mapCardToProto(card: SavedCardSnapshot): CreditCard {
  return {
    id: card.id,
    cardId: card.id,
    cardToken: card.cardToken,
    first4Digits: card.first4Digits,
    last4Digits: card.last4Digits,
    cardBrand: card.brand,
    expirationMonth: card.expirationMonth,
    expirationYear: card.expirationYear,
    holderName: card.holderName,
    authenticated: card.authenticated,
  };
}

export function mapWalletCardsToProto(wallet: Wallet | null): CreditCard[] {
  if (!wallet) return [];
  return wallet.cards
    .filter((card) => !card.blocked && !card.authenticationWindowClosed())
    .map((card) => mapCardToProto(card.toJSON()));
}

export function mapMethodToProto(
  method: DefaultPaymentMethod | null | undefined,
): ProtoMethod {
  if (method === DefaultPaymentMethod.CARD) return ProtoMethod.CARD;
  if (method === DefaultPaymentMethod.BALANCE) return ProtoMethod.BALANCE;
  return ProtoMethod.DEFAULT_PAYMENT_METHOD_UNSPECIFIED;
}

export function mapMethodFromProto(
  method: ProtoMethod,
): DefaultPaymentMethod | null {
  if (method === ProtoMethod.CARD) return DefaultPaymentMethod.CARD;
  if (method === ProtoMethod.BALANCE) return DefaultPaymentMethod.BALANCE;
  return null;
}
