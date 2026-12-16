import type { SignInGoogleContent, TapAuthStatus } from "@/shared/api/tap/types";

export type GatewaySignInPayload = {
  token: string;
  status: "PENDENT" | "READY" | string;
  pendent?: string[];
  hasCreditCard: boolean;
  user: {
    id: number;
    name: string;
    email: string;
    image?: string | null;
  };
};

export function mapGatewaySignIn(
  payload: GatewaySignInPayload,
): SignInGoogleContent {
  const status: TapAuthStatus =
    payload.status === "PENDENT" || payload.status === "pendent"
      ? "pendent"
      : "ready";

  return {
    token: payload.token,
    status,
    pendent: payload.pendent,
    hasCreditCard: payload.hasCreditCard,
    user: {
      id: payload.user.id,
      name: payload.user.name,
      email: payload.user.email,
      image: payload.user.image,
    },
  };
}
