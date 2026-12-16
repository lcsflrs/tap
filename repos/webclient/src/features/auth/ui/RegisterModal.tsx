import { useState } from "react";
import { BottomModal } from "@/shared/ui/BottomModal";
import { ModalHeader } from "@/shared/ui/ModalHeader";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { useGoogleSignIn } from "../model/use-google-signin";
import { useEmailOtp } from "../model/use-email-otp";
import { useCartTotals } from "@/features/payment/model/use-cart-totals";
import { useAuthStore } from "../model/auth.store";
import { usePaymentStore } from "@/features/payment/model/payment.store";
import { useShopStore } from "@/entities/shop/model/shop.store";
import { ROUTES, navigateHash } from "@/app/routing/use-hash-route";

type RegisterModalProps = {
  open: boolean;
  onClose: () => void;
};

function usePostSignIn() {
  const { spct } = useCartTotals();
  const shopId = useShopStore((s) => s.actualShopId);
  const closeAuth = useAuthStore((s) => s.closeModal);
  const openPayment = usePaymentStore((s) => s.openModal);

  return () => {
    const next = useAuthStore.getState().session;
    closeAuth();

    if (next?.status === "pendent") {
      useAuthStore.getState().openPendentData();
      return;
    }

    if (next?.status === "ready" && spct.length > 0) {
      openPayment();
      return;
    }

    if (shopId) {
      const params = new URLSearchParams();
      params.set("redirect-from-signin", "true");
      if (spct.length > 0) params.set("spct", JSON.stringify(spct));
      navigateHash(`${ROUTES.catalog(String(shopId))}?${params.toString()}`);
    }
  };
}

export function RegisterModal({ open, onClose }: RegisterModalProps) {
  const openEmailRequest = useAuthStore((s) => s.openEmailRequest);
  const afterSignIn = usePostSignIn();

  const { signInWithGoogle } = useGoogleSignIn({
    onSuccess: afterSignIn,
  });

  return (
    <BottomModal
      open={open}
      onClose={onClose}
      className="flex items-center justify-center"
      header={<ModalHeader title="Entrar" onClose={onClose} />}
    >
      <div className="mx-auto flex w-full max-w-sm flex-col gap-4 py-2 text-left">
        <GoogleSignInButton onClick={signInWithGoogle} />
        <div className="flex items-center gap-3 text-sm text-gray-500">
          <span className="h-px flex-1 bg-gray-200" />
          ou
          <span className="h-px flex-1 bg-gray-200" />
        </div>
        <button
          type="button"
          className="rounded-xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-800"
          onClick={openEmailRequest}
        >
          Continuar com e-mail
        </button>
        <a
          href="#/policy"
          className="text-center text-gray-600 underline"
          onClick={onClose}
        >
          Ver política de privacidade
        </a>
      </div>
    </BottomModal>
  );
}

type EmailRequestModalProps = {
  open: boolean;
  onClose: () => void;
};

export function EmailRequestModal({ open, onClose }: EmailRequestModalProps) {
  const openSignIn = useAuthStore((s) => s.openSignIn);
  const { requestCode, requesting } = useEmailOtp();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    await requestCode(email.trim(), fullName.trim());
  }

  return (
    <BottomModal
      open={open}
      onClose={onClose}
      header={<ModalHeader title="Entrar com e-mail" onClose={onClose} />}
    >
      <form
        className="flex w-full flex-col gap-4 pt-2 pb-1 text-left"
        onSubmit={onSubmit}
      >
        <label className="flex flex-col gap-1.5 text-sm text-gray-800">
          Nome
          <input
            className="h-12 w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base text-gray-900"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            autoComplete="name"
            required
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-gray-800">
          E-mail
          <input
            type="email"
            className="h-12 w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base text-gray-900"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <button
          type="submit"
          disabled={requesting}
          className="h-12 w-full rounded-xl bg-brand px-4 text-sm font-medium text-white disabled:opacity-60"
        >
          {requesting ? "Enviando…" : "Enviar código"}
        </button>
        <button
          type="button"
          className="self-center text-sm text-gray-600 underline"
          onClick={openSignIn}
        >
          Voltar
        </button>
      </form>
    </BottomModal>
  );
}

type EmailVerifyModalProps = {
  open: boolean;
  onClose: () => void;
};

export function EmailVerifyModal({ open, onClose }: EmailVerifyModalProps) {
  const pendingEmail = useAuthStore((s) => s.pendingEmail);
  const openEmailRequest = useAuthStore((s) => s.openEmailRequest);
  const afterSignIn = usePostSignIn();
  const { requestCode, verifyCode, requesting, verifying } = useEmailOtp({
    onVerified: afterSignIn,
  });
  const [code, setCode] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingEmail?.email || !code.trim()) return;
    await verifyCode(pendingEmail.email, code.trim());
  }

  async function onResend() {
    if (!pendingEmail) return;
    await requestCode(pendingEmail.email, pendingEmail.fullName);
  }

  return (
    <BottomModal
      open={open}
      onClose={onClose}
      header={<ModalHeader title="Código de verificação" onClose={onClose} />}
    >
      <form
        className="flex w-full flex-col gap-4 pt-2 pb-1 text-left"
        onSubmit={onSubmit}
      >
        <p className="text-sm text-gray-600">
          Enviamos um código para{" "}
          <span className="font-medium text-gray-900">
            {pendingEmail?.email ?? "seu e-mail"}
          </span>
          .
        </p>
        <label className="flex flex-col gap-1.5 text-sm text-gray-800">
          Código
          <input
            className="h-12 w-full min-w-0 rounded-xl border border-gray-300 px-3 text-center text-base tracking-widest text-gray-900"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            required
          />
        </label>
        <button
          type="submit"
          disabled={verifying || code.length !== 6}
          className="h-12 w-full rounded-xl bg-brand px-4 text-sm font-medium text-white disabled:opacity-60"
        >
          {verifying ? "Verificando…" : "Confirmar"}
        </button>
        <button
          type="button"
          disabled={requesting}
          className="self-center text-sm text-gray-600 underline disabled:opacity-60"
          onClick={onResend}
        >
          {requesting ? "Reenviando…" : "Reenviar código"}
        </button>
        <button
          type="button"
          className="self-center text-sm text-gray-600 underline"
          onClick={openEmailRequest}
        >
          Alterar e-mail
        </button>
      </form>
    </BottomModal>
  );
}
