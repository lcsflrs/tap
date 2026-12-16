import type { ApolloClient } from "@apollo/client";
import type { AddCardFormValues, CardData } from "@/shared/api/tap/types";
import { env } from "@/shared/config/env";
import {
  ADD_CREDIT_CARD,
  AUTHENTICATE_CARD,
  CARD_TOKENIZATION_SESSION,
  CREDIT_CARDS,
  DEFAULT_CREDIT_CARD,
  SET_DEFAULT_PAYMENT_METHOD,
  WALLET_INFO,
} from "./wallet.graphql";

export type GatewayPaymentMethod = "CARD" | "BALANCE";

export type GatewayWalletInfo = {
  balance: number;
  defaultPaymentMethod: "card" | "balance" | null;
};

type CreditCardGql = CardData;

export type CardTokenizationSession = {
  accessToken: string;
  expiresInSeconds: number;
  tokenizeUrl: string;
};

function mapMethod(
  method: GatewayPaymentMethod | null | undefined,
): "card" | "balance" | null {
  if (method === "CARD") return "card";
  if (method === "BALANCE") return "balance";
  return null;
}

export function mapTokenizedCard(
  raw: Record<string, unknown>,
): {
  cardToken: string;
  providerCardId: string;
  first4Digits: string;
  last4Digits: string;
  cardBrand: string;
  expirationMonth: string;
  expirationYear: string;
  holderName: string;
} {
  const token = String(raw.token ?? raw.id ?? "");
  return {
    cardToken: token,
    providerCardId: String(raw.id ?? raw.card_id ?? token),
    first4Digits: String(raw.first4_digits ?? raw.first4Digits ?? ""),
    last4Digits: String(raw.last4_digits ?? raw.last4Digits ?? ""),
    cardBrand: String(raw.brand ?? raw.card_brand ?? raw.cardBrand ?? ""),
    expirationMonth: String(
      raw.expiration_month ?? raw.expirationMonth ?? "",
    ),
    expirationYear: String(raw.expiration_year ?? raw.expirationYear ?? ""),
    holderName: String(raw.holder_name ?? raw.holderName ?? ""),
  };
}

export async function fetchCreditCards(client: ApolloClient): Promise<{
  creditCards: CardData[];
  defaultCardId: string | null;
}> {
  const result = await client.query<{
    creditCards: {
      creditCards: CreditCardGql[];
      defaultCardId?: string | null;
    };
  }>({ query: CREDIT_CARDS });
  const payload = result.data?.creditCards;
  return {
    creditCards: payload?.creditCards ?? [],
    defaultCardId: payload?.defaultCardId ?? null,
  };
}

export async function fetchDefaultCreditCard(
  client: ApolloClient,
): Promise<CardData | null> {
  const result = await client.query<{ defaultCreditCard: CreditCardGql | null }>(
    { query: DEFAULT_CREDIT_CARD },
  );
  return result.data?.defaultCreditCard ?? null;
}

export async function fetchWalletInfo(
  client: ApolloClient,
): Promise<GatewayWalletInfo> {
  const result = await client.query<{
    walletInfo: {
      balanceInCents: number;
      defaultPaymentMethod?: GatewayPaymentMethod | null;
    };
  }>({ query: WALLET_INFO });
  const payload = result.data?.walletInfo;
  return {
    balance: payload?.balanceInCents ?? 0,
    defaultPaymentMethod: mapMethod(payload?.defaultPaymentMethod),
  };
}

export async function fetchCardTokenizationSession(
  client: ApolloClient,
): Promise<CardTokenizationSession> {
  const result = await client.query<{
    cardTokenizationSession: CardTokenizationSession;
  }>({
    query: CARD_TOKENIZATION_SESSION,
    fetchPolicy: "network-only",
  });
  const session = result.data?.cardTokenizationSession;
  if (!session?.accessToken || !session.tokenizeUrl) {
    throw new Error("Sessão de tokenização indisponível");
  }
  return session;
}

function isStubTokenizationSession(
  session: CardTokenizationSession,
): boolean {
  return (
    session.tokenizeUrl.startsWith("stub:") ||
    session.accessToken.startsWith("stub-")
  );
}

function inferBrand(pan: string): string {
  if (pan.startsWith("4")) return "Visa";
  if (pan.startsWith("5")) return "Mastercard";
  if (pan.startsWith("3")) return "Amex";
  return "Visa";
}

async function simulateTokenizeCard(
  values: AddCardFormValues,
): Promise<Record<string, unknown>> {
  const pan = values.cardNumber.replace(/\s/g, "");
  const [month, year] = values.cardDate.split("/");
  const ms = 2_000 + Math.floor(Math.random() * 6_001);
  await new Promise((resolve) => setTimeout(resolve, ms));
  const token = `tok_stub_${crypto.randomUUID()}`;
  return {
    token,
    id: token,
    first4_digits: pan.slice(0, 4),
    last4_digits: pan.slice(-4),
    brand: inferBrand(pan),
    expiration_month: month,
    expiration_year: year,
    holder_name: values.cardHolderName,
  };
}

export async function tokenizeCard(
  session: CardTokenizationSession,
  values: AddCardFormValues,
): Promise<Record<string, unknown>> {
  if (!env.isTapProd && isStubTokenizationSession(session)) {
    return simulateTokenizeCard(values);
  }

  const [month, year] = values.cardDate.split("/");
  try {
    const response = await fetch(session.tokenizeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.accessToken}`,
      },
      body: JSON.stringify({
        holder_name: values.cardHolderName,
        card_number: values.cardNumber.replace(/\s/g, ""),
        expiration_month: Number(month),
        expiration_year: Number(year),
        security_code: values.cardCvv,
      }),
    });
    let data: {
      id?: string;
      card?: Record<string, unknown>;
      [key: string]: unknown;
    };
    try {
      data = (await response.json()) as typeof data;
    } catch {
      throw new Error("Falha ao tokenizar cartão");
    }
    if (!response.ok) {
      throw new Error("Falha ao tokenizar cartão");
    }
    const card = (data.card ?? data) as Record<string, unknown>;
    return {
      ...card,
      token: data.id ?? card.token,
      id: card.id ?? data.id,
    };
  } catch (err) {
    if (!env.isTapProd) {
      return simulateTokenizeCard(values);
    }
    throw err;
  }
}

export async function addCreditCard(
  client: ApolloClient,
  input: ReturnType<typeof mapTokenizedCard> & {
    taxpayerId: string;
    phoneNumber?: string;
  },
): Promise<CardData> {
  const result = await client.mutate<{ addCreditCard: CreditCardGql }>({
    mutation: ADD_CREDIT_CARD,
    variables: { input },
  });
  const card = result.data?.addCreditCard;
  if (!card) throw new Error("Resposta vazia do addCreditCard");
  return card;
}

export async function setDefaultPaymentMethod(
  client: ApolloClient,
  input: { paymentMethod: GatewayPaymentMethod; cardId?: string | null },
): Promise<{ paymentMethod: "card" | "balance"; defaultCardId: string | null }> {
  const result = await client.mutate<{
    setDefaultPaymentMethod: {
      paymentMethod: GatewayPaymentMethod;
      defaultCardId?: string | null;
    };
  }>({
    mutation: SET_DEFAULT_PAYMENT_METHOD,
    variables: { input },
  });
  const payload = result.data?.setDefaultPaymentMethod;
  if (!payload) throw new Error("Resposta vazia do setDefaultPaymentMethod");
  const paymentMethod = mapMethod(payload.paymentMethod);
  if (!paymentMethod) {
    throw new Error("Método de pagamento inválido");
  }
  return {
    paymentMethod,
    defaultCardId: payload.defaultCardId ?? null,
  };
}

export async function authenticateCard(
  client: ApolloClient,
  input: { cardId: string; centsAmount: number },
): Promise<CardData[]> {
  const result = await client.mutate<{ authenticateCard: CreditCardGql[] }>({
    mutation: AUTHENTICATE_CARD,
    variables: { input },
  });
  return result.data?.authenticateCard ?? [];
}
