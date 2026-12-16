import { useMutation } from "@apollo/client/react";
import { toast } from "@/shared/lib/toast";
import {
  REQUEST_EMAIL_OTP,
  VERIFY_EMAIL_OTP,
} from "@/features/auth/api/auth.graphql";
import { useAuthStore } from "@/features/auth/model/auth.store";
import {
  mapGatewaySignIn,
  type GatewaySignInPayload,
} from "@/features/auth/model/map-gateway-sign-in";

type UseEmailOtpOptions = {
  onVerified?: () => void;
};

export function useEmailOtp({ onVerified }: UseEmailOtpOptions = {}) {
  const setSessionFromSignIn = useAuthStore((s) => s.setSessionFromSignIn);
  const openEmailVerify = useAuthStore((s) => s.openEmailVerify);
  const setPendingEmail = useAuthStore((s) => s.setPendingEmail);

  const [requestMutation, { loading: requesting }] = useMutation<{
    requestEmailOtp: { ok: boolean; expiresInSeconds: number };
  }>(REQUEST_EMAIL_OTP);

  const [verifyMutation, { loading: verifying }] = useMutation<{
    verifyEmailOtp: GatewaySignInPayload;
  }>(VERIFY_EMAIL_OTP);

  async function requestCode(email: string, fullName: string) {
    try {
      await requestMutation({
        variables: { input: { email, fullName } },
      });
      setPendingEmail({ email, fullName });
      openEmailVerify();
      toast.success("Código enviado. Confira seu e-mail (em dev, veja o log do auth).");
    } catch (error) {
      console.error(error);
      toast.error("Não foi possível enviar o código.");
    }
  }

  async function verifyCode(email: string, code: string) {
    try {
      const result = await verifyMutation({
        variables: { input: { email, code } },
      });
      const payload = result.data?.verifyEmailOtp;
      if (!payload) throw new Error("Resposta vazia do verifyEmailOtp");
      setSessionFromSignIn(mapGatewaySignIn(payload));
      onVerified?.();
    } catch (error) {
      console.error(error);
      toast.error("Código inválido ou expirado.");
    }
  }

  return {
    requestCode,
    verifyCode,
    requesting,
    verifying,
  };
}
