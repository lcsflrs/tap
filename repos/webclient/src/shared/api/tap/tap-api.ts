import { env } from "@/shared/config/env";
import { authHeaders, tapApiClient } from "./client";
import type {
  AddCardFormValues,
  CardData,
  CreateOrderRequest,
  CreateOrderResponse,
  PixTransaction,
  ShopCatalogResponse,
  SignInGoogleContent,
  WalletInfo,
} from "./types";

type Envelope<T> = { data: T; content?: T };

function unwrap<T>(payload: Envelope<T> | T): T {
  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload as Envelope<T>).data;
  }
  if (payload && typeof payload === "object" && "content" in payload) {
    return ((payload as { content?: T }).content ?? payload) as T;
  }
  return payload as T;
}

export const tapApi = {
  async signInGoogle(body: {
    email: string;
    fullName: string;
  }): Promise<SignInGoogleContent> {
    const { data } = await tapApiClient.post("/signin/google", body);
    return (data.content ?? data.data ?? data) as SignInGoogleContent;
  },

  async submitPendentData(
    token: string,
    body: { document: string; phone: string },
  ): Promise<void> {
    await tapApiClient.post("/signin/pendent-data", body, {
      headers: authHeaders(token),
    });
  },

  async getShopCatalog(shopId: string | number): Promise<ShopCatalogResponse> {
    const { data } = await tapApiClient.get(`/store/shop-catalog/${shopId}`);
    return unwrap(data) as ShopCatalogResponse;
  },

  async getWalletInfo(token: string): Promise<WalletInfo> {
    const { data } = await tapApiClient.get(
      "/payment/get-customer-wallet-info",
      { headers: authHeaders(token) },
    );
    return unwrap(data) as WalletInfo;
  },

  async getAllCards(token: string): Promise<{
    creditCards: CardData[];
    defaultCardId: string | null;
  }> {
    const { data } = await tapApiClient.get("/customer/get-all-credit-cards/", {
      headers: authHeaders(token),
    });
    const payload = unwrap(data) as {
      creditCards: CardData[];
      defaultCardId: string | null;
    };
    return {
      creditCards: payload.creditCards ?? [],
      defaultCardId: payload.defaultCardId ?? null,
    };
  },

  async getDefaultCreditCard(token: string): Promise<CardData> {
    const { data } = await tapApiClient.get("/customer/default-credit-card", {
      headers: authHeaders(token),
    });
    const payload = unwrap(data) as { defaultCreditCard: CardData };
    return payload.defaultCreditCard;
  },

  async setDefaultPaymentMethod(
    token: string,
    body: { cardId: string | null; paymentMethod: "card" | "balance" },
  ): Promise<void> {
    await tapApiClient.post("/customer/set-default-payment", body, {
      headers: authHeaders(token),
    });
  },

  async createOrder(
    token: string,
    body: CreateOrderRequest,
  ): Promise<CreateOrderResponse> {
    const { data } = await tapApiClient.post("/customer/create-order", body, {
      headers: authHeaders(token),
    });
    return unwrap(data) as CreateOrderResponse;
  },

  async fetchSpecialToken(token: string): Promise<string> {
    const { data } = await tapApiClient.get("/payment/special-token", {
      headers: authHeaders(token),
    });
    const payload = (data.content ?? data.data ?? data) as {
      specialToken: string;
    };
    return payload.specialToken;
  },

  async tokenizeIopay(
    values: AddCardFormValues,
    specialToken: string,
  ): Promise<Record<string, unknown>> {
    const iopayUrl = env.isTapProd
      ? "https://api.iopay.com.br/api/v1/card/tokenize/token"
      : "https://sandbox.api.iopay.com.br/api/v1/card/tokenize/token";

    const { data } = await tapApiClient.post(
      iopayUrl,
      {
        holder_name: values.cardHolderName,
        card_number: values.cardNumber.replace(/\s/g, ""),
        expiration_month: values.cardDate.split("/")[0],
        expiration_year: values.cardDate.split("/")[1],
        security_code: values.cardCvv,
      },
      { headers: authHeaders(specialToken) },
    );

    return {
      ...data.card,
      token: data.id,
      id: data.card?.id,
    };
  },

  async addCreditCard(
    card: Record<string, unknown>,
    token: string,
  ): Promise<CardData> {
    const { data } = await tapApiClient.post(
      "/customer/add-credit-card",
      { ...card },
      { headers: authHeaders(token) },
    );
    const payload = unwrap(data) as { creditCard: CardData };
    return payload.creditCard ?? (unwrap(data) as CardData);
  },

  async authenticateCard(
    token: string,
    body: { centsAmount: number; creditCardId: number | string },
  ): Promise<CardData[] | void> {
    const { data } = await tapApiClient.post(
      "/payment/authenticate-card",
      body,
      { headers: authHeaders(token) },
    );
    const payload = (data.content ?? data.data ?? data) as {
      creditCards?: CardData[];
      creditCard?: CardData;
    };
    return payload.creditCards;
  },

  async createPixTransaction(
    token: string,
    amountInCents: number,
  ): Promise<PixTransaction> {
    const { data } = await tapApiClient.post(
      "/payment/pix-transactions",
      { amountInCents },
      { headers: authHeaders(token) },
    );
    return unwrap(data) as PixTransaction;
  },

  async getPixStatus(
    token: string,
    transactionId: string,
  ): Promise<{ status: string }> {
    const { data } = await tapApiClient.post(
      "/payment/get-pix-status",
      { transactionId },
      { headers: authHeaders(token) },
    );
    return unwrap(data) as { status: string };
  },
};
