import { useCallback } from "react";
import { useApolloClient } from "@apollo/client/react";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { usePaymentStore } from "@/features/payment/model/payment.store";
import { setDefaultPaymentMethod } from "@/features/payment/api/wallet.client";

export function useChoosePaymentMethod() {
  const token = useAuthStore((s) => s.session?.token);
  const defaultCardId = usePaymentStore((s) => s.defaultCardId);
  const setDefaultCardId = usePaymentStore((s) => s.setDefaultCardId);
  const setDefaultPaymentMethodStore = usePaymentStore(
    (s) => s.setDefaultPaymentMethod,
  );
  const client = useApolloClient();

  const handleChoosePaymentMethod = useCallback(
    async (method: "card" | "balance", cardId?: string) => {
      if (!token) return;

      if (method === "balance") {
        setDefaultCardId(null);
        setDefaultPaymentMethodStore("balance");
        await setDefaultPaymentMethod(client, { paymentMethod: "BALANCE" });
        return;
      }

      if (method === "card" && cardId && cardId !== defaultCardId) {
        setDefaultCardId(cardId);
        setDefaultPaymentMethodStore("card");
        await setDefaultPaymentMethod(client, {
          paymentMethod: "CARD",
          cardId,
        });
      }
    },
    [
      token,
      client,
      defaultCardId,
      setDefaultCardId,
      setDefaultPaymentMethodStore,
    ],
  );

  return { handleChoosePaymentMethod };
}
