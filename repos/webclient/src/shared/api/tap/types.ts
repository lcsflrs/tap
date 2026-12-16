export type TapAuthStatus = "pendent" | "ready";

export type TapUser = {
  id: number;
  name: string;
  email: string;
  image?: string | null;
};

export type SignInGoogleContent = {
  token: string;
  user: TapUser;
  status: TapAuthStatus;
  pendent?: string[];
  hasCreditCard: boolean;
  hasIngressForPartiesIds?: number[];
  partyPromoterIds?: number[];
  wasInvitedToPartiesIds?: number[];
};

export type ShopCatalogProduct = {
  id: number;
  productId?: number;
  name: string;
  priceInCents: number;
  containerType?: string;
  dosage?: string;
  currency?: string;
  productType: string;
  image?: string;
};

export type ShopCatalogResponse = {
  catalog: ShopCatalogProduct[];
};

export type WalletInfo = {
  balance: number;
  defaultPaymentMethod: "card" | "balance" | null | "";
};

export type CardData = {
  id: string;
  cardId: string;
  cardToken: string;
  first4Digits: string;
  last4Digits: string;
  cardBrand: string;
  expirationMonth: string;
  expirationYear: string;
  holderName: string;
  authenticated: boolean;
};

export type CreateOrderRequest = {
  shopProductList: Array<{ shopProductId: number; quantity: number }>;
  shopId: number;
  installments: number;
};

export type CreateOrderResponse = {
  orderId: string | number;
  jwtToken: string;
};

export type AddCardFormValues = {
  cardHolderName: string;
  cardNumber: string;
  cardDate: string;
  cardCvv: string;
};

export type PixTransaction = {
  transactionId: string;
  qrCode?: string;
  qrcode?: string;
  copyPaste?: string;
  [key: string]: unknown;
};
