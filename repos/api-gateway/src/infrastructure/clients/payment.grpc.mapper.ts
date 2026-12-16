import { DefaultPaymentMethod as ProtoMethod } from '@tap/contracts/payment/v1';
import type { CreditCard } from '@tap/contracts/payment/v1';
import {
  CreditCardModel,
  DefaultPaymentMethodGql,
} from '../../application/wallet/dto/wallet.models';

export function mapCardFromProto(card: CreditCard): CreditCardModel {
  return {
    id: card.id,
    cardId: card.cardId || card.id,
    cardToken: card.cardToken,
    first4Digits: card.first4Digits,
    last4Digits: card.last4Digits,
    cardBrand: card.cardBrand,
    expirationMonth: card.expirationMonth,
    expirationYear: card.expirationYear,
    holderName: card.holderName,
    authenticated: card.authenticated,
  };
}

export function mapMethodFromProto(
  method: ProtoMethod,
): DefaultPaymentMethodGql | null {
  if (method === ProtoMethod.CARD) return DefaultPaymentMethodGql.CARD;
  if (method === ProtoMethod.BALANCE) return DefaultPaymentMethodGql.BALANCE;
  return null;
}

export function mapMethodToProto(method: DefaultPaymentMethodGql): ProtoMethod {
  if (method === DefaultPaymentMethodGql.CARD) return ProtoMethod.CARD;
  return ProtoMethod.BALANCE;
}
