import { useEffect } from "react";
import { useApolloClient } from "@apollo/client/react";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { fetchCreditCards, fetchWalletInfo } from "../api/wallet.client";
import { usePaymentStore } from "../model/payment.store";
import { ChoosePaymentMethodStoreModal } from "./ChoosePaymentMethodStoreModal";
import { ConfirmPaymentMethodModal } from "./ConfirmPaymentMethodModal";
import { InsufficientBalanceModal } from "./InsufficientBalanceModal";
import { AddCardModal } from "./AddCardModal";
import { AuthenticateCardModal } from "./AuthenticateCardModal";

export function PaymentHost() {
  const open = usePaymentStore((s) => s.open);
  const modalContent = usePaymentStore((s) => s.modalContent);
  const closeModal = usePaymentStore((s) => s.closeModal);
  const setCards = usePaymentStore((s) => s.setCards);
  const setDefaultCardId = usePaymentStore((s) => s.setDefaultCardId);
  const setDefaultPaymentMethod = usePaymentStore(
    (s) => s.setDefaultPaymentMethod,
  );
  const token = useAuthStore((s) => s.session?.token);
  const client = useApolloClient();

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    (async () => {
      try {
        const [cardsResult, wallet] = await Promise.all([
          fetchCreditCards(client),
          fetchWalletInfo(client),
        ]);
        if (cancelled) return;
        setCards(cardsResult.creditCards);
        setDefaultCardId(cardsResult.defaultCardId);
        if (
          wallet.defaultPaymentMethod === "card" ||
          wallet.defaultPaymentMethod === "balance"
        ) {
          setDefaultPaymentMethod(wallet.defaultPaymentMethod);
        }
      } catch (error) {
        console.error(error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, client, setCards, setDefaultCardId, setDefaultPaymentMethod]);

  return (
    <>
      <ChoosePaymentMethodStoreModal
        open={open && modalContent === "choose-payment-method-store"}
        onClose={closeModal}
      />
      <ConfirmPaymentMethodModal
        open={open && modalContent === "confirm-payment-method"}
        onClose={closeModal}
      />
      <InsufficientBalanceModal
        open={open && modalContent === "insufficient-balance"}
        onClose={closeModal}
      />
      <AddCardModal
        open={open && modalContent === "addCard"}
        onClose={closeModal}
      />
      <AuthenticateCardModal
        open={open && modalContent === "authenticate-card-wallet"}
        onClose={closeModal}
      />
    </>
  );
}
