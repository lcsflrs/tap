import { useMutation } from "@apollo/client/react";
import { useGoogleLogin } from "@react-oauth/google";
import { toast } from "@/shared/lib/toast";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { SIGN_IN_GOOGLE } from "@/features/auth/api/auth.graphql";
import {
  mapGatewaySignIn,
  type GatewaySignInPayload,
} from "@/features/auth/model/map-gateway-sign-in";
import { env } from "@/shared/config/env";

type UseGoogleSignInOptions = {
  onSuccess?: () => void;
};

export function useGoogleSignIn({ onSuccess }: UseGoogleSignInOptions = {}) {
  const setSessionFromSignIn = useAuthStore((s) => s.setSessionFromSignIn);
  const [signInGoogleMutation] = useMutation<{
    signInGoogle: GatewaySignInPayload;
  }>(SIGN_IN_GOOGLE);

  const login = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      try {
        const result = await signInGoogleMutation({
          variables: {
            input: { accessToken: tokenResponse.access_token },
          },
        });
        const payload = result.data?.signInGoogle;
        if (!payload) throw new Error("Resposta vazia do signInGoogle");
        setSessionFromSignIn(mapGatewaySignIn(payload));
        onSuccess?.();
      } catch (error) {
        console.error(error);
        toast.error("Não foi possível entrar com o Google.");
      }
    },
    onError: () => toast.error("Login Google cancelado ou falhou."),
  });

  return {
    signInWithGoogle: () => {
      if (!env.googleClientId) {
        toast.error("VITE_GOOGLE_CLIENT_ID não configurado.");
        return;
      }
      login();
    },
  };
}
