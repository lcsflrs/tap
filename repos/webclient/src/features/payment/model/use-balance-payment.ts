import { useCallback } from "react";
import { useApolloClient } from "@apollo/client/react";
import { toast } from "@/shared/lib/toast";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { usePaymentStore } from "@/features/payment/model/payment.store";
import { useCartTotals } from "@/features/payment/model/use-cart-totals";
import { useShopStore } from "@/entities/shop/model/shop.store";
import { fetchWalletInfo } from "@/features/payment/api/wallet.client";
import { tapApi } from "@/shared/api/tap/tap-api";
import { ROUTES, navigateHash } from "@/app/routing/use-hash-route";

export function useBalancePayment() {
  const token = useAuthStore((s) => s.session?.token);
  const actualShopId = useShopStore((s) => s.actualShopId);
  const { totalProductPriceInCents, shopProductList } = useCartTotals();
  const setModalContent = usePaymentStore((s) => s.setModalContent);
  const openModal = usePaymentStore((s) => s.openModal);
  const setOrderId = usePaymentStore((s) => s.setOrderId);
  const setJwtToken = usePaymentStore((s) => s.setJwtToken);
  const setDefaultPaymentMethod = usePaymentStore(
    (s) => s.setDefaultPaymentMethod,
  );
  const client = useApolloClient();

  const handleBalancePayment = useCallback(async () => {
    if (!token) {
      toast.error("Sessão inválida. Faça login novamente.");
      return;
    }
    if (!actualShopId) {
      toast.error("Loja inválida.");
      return;
    }

    try {
      const wallet = await fetchWalletInfo(client);
      setDefaultPaymentMethod(
        wallet.defaultPaymentMethod === "balance" ||
          wallet.defaultPaymentMethod === "card"
          ? wallet.defaultPaymentMethod
          : "balance",
      );

      if (wallet.balance >= totalProductPriceInCents) {
        const response = await tapApi.createOrder(token, {
          shopProductList,
          shopId: actualShopId,
          installments: 1,
        });
        setJwtToken(response.jwtToken);
        setOrderId(String(response.orderId));
        setDefaultPaymentMethod("balance");
        navigateHash(ROUTES.checkout);
      } else {
        setModalContent("insufficient-balance");
        openModal("insufficient-balance");
      }
    } catch (error: unknown) {
      console.error(error);
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ??
        "Erro ao processar pagamento com saldo. Tente novamente.";
      toast.error(message);
    }
  }, [
    client,
    token,
    actualShopId,
    totalProductPriceInCents,
    shopProductList,
    setModalContent,
    openModal,
    setOrderId,
    setJwtToken,
    setDefaultPaymentMethod,
  ]);

  return { handleBalancePayment };
}
