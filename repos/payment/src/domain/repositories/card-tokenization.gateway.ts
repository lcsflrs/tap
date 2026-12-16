export type CardTokenizationSession = {
  accessToken: string;
  expiresInSeconds: number;
  tokenizeUrl: string;
};

export type IopayBuyerInput = {
  email: string;
  firstName: string;
  lastName?: string;
  taxpayerId: string;
  phoneNumber?: string;
};

export type AssociatedCard = {
  providerCardId: string;
  cardToken: string;
  first4Digits: string;
  last4Digits: string;
  brand: string;
  expirationMonth: string;
  expirationYear: string;
  holderName: string;
};

export abstract class CardTokenizationGateway {
  abstract createSession(): Promise<CardTokenizationSession>;
  abstract ensureBuyer(input: IopayBuyerInput): Promise<string>;
  abstract associateToken(
    iopayCustomerId: string,
    token: string,
  ): Promise<AssociatedCard>;
}
