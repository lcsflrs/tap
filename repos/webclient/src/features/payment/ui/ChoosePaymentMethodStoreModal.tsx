import { useEffect, useState } from "react";
import { ChevronRight, CreditCard, Wallet } from "lucide-react";
import { toast } from "@/shared/lib/toast";
import { BottomModal } from "@/shared/ui/BottomModal";
import { ModalHeader } from "@/shared/ui/ModalHeader";
import { formatCents } from "@/shared/lib/format";
import { useApolloClient } from "@apollo/client/react";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { fetchWalletInfo } from "../api/wallet.client";
import { usePaymentStore } from "../model/payment.store";
import { useChoosePaymentMethod } from "../model/use-choose-payment-method";
import { useBalancePayment } from "../model/use-balance-payment";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function ChoosePaymentMethodStoreModal({ open, onClose }: Props) {
  const token = useAuthStore((s) => s.session?.token);
  const cards = usePaymentStore((s) => s.cards);
  const setModalContent = usePaymentStore((s) => s.setModalContent);
  const { handleChoosePaymentMethod } = useChoosePaymentMethod();
  const { handleBalancePayment } = useBalancePayment();
  const client = useApolloClient();

  const [loadingBalance, setLoadingBalance] = useState(false);
  const [balanceInCents, setBalanceInCents] = useState<number | null>(null);

  useEffect(() => {
    if (!open || !token) return;
    let cancelled = false;

    (async () => {
      setLoadingBalance(true);
      setBalanceInCents(null);
      try {
        const wallet = await fetchWalletInfo(client);
        if (!cancelled) setBalanceInCents(wallet.balance ?? 0);
      } catch {
        if (!cancelled) {
          setBalanceInCents(0);
          toast.error("Não foi possível carregar seu saldo.");
        }
      } finally {
        if (!cancelled) setLoadingBalance(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, token, client]);

  async function handleChooseBalance() {
    try {
      await handleChoosePaymentMethod("balance");
      onClose();
      await handleBalancePayment();
    } catch (error) {
      console.error(error);
    }
  }

  async function handleChooseCard() {
    if (cards.length > 0) {
      try {
        const card = cards[cards.length - 1]!;
        await handleChoosePaymentMethod("card", card.cardId);
        setModalContent("confirm-payment-method");
      } catch (error) {
        console.error(error);
      }
    } else {
      setModalContent("addCard");
    }
  }

  const balanceText = loadingBalance || balanceInCents === null
    ? "Carregando..."
    : `Disponível: ${formatCents(balanceInCents)}`;

  const cardText =
    cards.length > 0
      ? `${cards.length} ${cards.length === 1 ? "cartão cadastrado" : "cartões cadastrados"}`
      : "Nenhum cartão cadastrado ainda";

  return (
    <BottomModal
      open={open}
      onClose={onClose}
      className="flex items-center justify-center"
      header={
        <ModalHeader
          title="Escolha o método de pagamento"
          onClose={onClose}
        />
      }
    >
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={handleChooseBalance}
          className="flex items-center gap-3 rounded-lg bg-[#00a3e93b] pr-2"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-l-lg bg-[#00A3E9]">
            <Wallet className="h-5 w-5 text-white" />
          </div>
          <div className="flex flex-col text-left">
            <p className="text-sm text-gray-900">Saldo (PIX)</p>
            <p className="text-xs text-gray-600">{balanceText}</p>
          </div>
          <ChevronRight className="ml-auto h-3.5 w-3.5 text-[#0053EA]" />
        </button>

        <button
          type="button"
          onClick={handleChooseCard}
          className="flex items-center gap-3 rounded-lg bg-[#b65dff2f] pr-2"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-l-lg bg-brand">
            <CreditCard className="h-5 w-5 text-white" />
          </div>
          <div className="flex flex-col text-left">
            <p className="text-sm text-gray-900">Cartão de Crédito</p>
            <p className="w-48 text-xs text-gray-600">{cardText}</p>
          </div>
          <ChevronRight className="ml-auto h-3.5 w-3.5 text-brand" />
        </button>
      </div>
    </BottomModal>
  );
}
