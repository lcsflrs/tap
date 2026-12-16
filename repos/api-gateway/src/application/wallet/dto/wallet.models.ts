import {
  Field,
  InputType,
  Int,
  ObjectType,
  registerEnumType,
} from '@nestjs/graphql';

export enum DefaultPaymentMethodGql {
  CARD = 'CARD',
  BALANCE = 'BALANCE',
}

registerEnumType(DefaultPaymentMethodGql, {
  name: 'DefaultPaymentMethod',
  description: 'Método de pagamento padrão do cliente',
});

@ObjectType('CreditCard')
export class CreditCardModel {
  @Field()
  id: string;

  @Field()
  cardId: string;

  @Field()
  cardToken: string;

  @Field()
  first4Digits: string;

  @Field()
  last4Digits: string;

  @Field()
  cardBrand: string;

  @Field()
  expirationMonth: string;

  @Field()
  expirationYear: string;

  @Field()
  holderName: string;

  @Field()
  authenticated: boolean;
}

@ObjectType('CardTokenizationSession')
export class CardTokenizationSessionModel {
  @Field()
  accessToken: string;

  @Field(() => Int)
  expiresInSeconds: number;

  @Field()
  tokenizeUrl: string;
}

@ObjectType('CreditCardsPayload')
export class CreditCardsPayload {
  @Field(() => [CreditCardModel])
  creditCards: CreditCardModel[];

  @Field({ nullable: true })
  defaultCardId?: string | null;
}

@ObjectType('WalletInfo')
export class WalletInfoModel {
  @Field(() => Int)
  balanceInCents: number;

  @Field(() => DefaultPaymentMethodGql, { nullable: true })
  defaultPaymentMethod?: DefaultPaymentMethodGql | null;
}

@ObjectType('SetDefaultPaymentMethodPayload')
export class SetDefaultPaymentMethodPayload {
  @Field(() => DefaultPaymentMethodGql)
  paymentMethod: DefaultPaymentMethodGql;

  @Field({ nullable: true })
  defaultCardId?: string | null;
}

@InputType()
export class AddCreditCardInput {
  @Field()
  cardToken: string;

  @Field()
  providerCardId: string;

  @Field({ nullable: true })
  first4Digits?: string;

  @Field()
  last4Digits: string;

  @Field()
  cardBrand: string;

  @Field()
  expirationMonth: string;

  @Field()
  expirationYear: string;

  @Field()
  holderName: string;

  @Field({ nullable: true })
  provider?: string;

  @Field()
  taxpayerId: string;

  @Field({ nullable: true })
  phoneNumber?: string;
}

@InputType()
export class SetDefaultPaymentMethodInput {
  @Field(() => DefaultPaymentMethodGql)
  paymentMethod: DefaultPaymentMethodGql;

  @Field({ nullable: true })
  cardId?: string | null;
}

@InputType()
export class AuthenticateCardInput {
  @Field()
  cardId: string;

  @Field(() => Int)
  centsAmount: number;
}
