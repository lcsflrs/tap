import { useCallback, useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { toast } from "@/shared/lib/toast";
import { BottomModal } from "@/shared/ui/BottomModal";
import { ModalHeader } from "@/shared/ui/ModalHeader";
import { useApolloClient } from "@apollo/client/react";
import { formatCents } from "@/shared/lib/format";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { fetchWalletInfo } from "../api/wallet.client";
import { usePaymentStore } from "../model/payment.store";
import { useCartTotals } from "../model/use-cart-totals";
import { AddBalanceModal } from "./AddBalanceModal";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function InsufficientBalanceModal({ open, onClose }: Props) {
  const token = useAuthStore((s) => s.session?.token);
  const setModalContent = usePaymentStore((s) => s.setModalContent);
  const { totalProductPriceFormatted, totalProductPriceInCents } =
    useCartTotals();
  const client = useApolloClient();

  const [isAddBalanceOpen, setIsAddBalanceOpen] = useState(false);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [balanceInCents, setBalanceInCents] = useState<number | null>(null);
  const [suggestedValue, setSuggestedValue] = useState<number | null>(null);

  const fetchBalance = useCallback(async () => {
    if (!token) return;
    try {
      setLoadingBalance(true);
      const wallet = await fetchWalletInfo(client);
      setBalanceInCents(Number(wallet.balance));
    } catch {
      setBalanceInCents(0);
      toast.error("Não foi possível carregar seu saldo.");
    } finally {
      setLoadingBalance(false);
    }
  }, [token, client]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      void fetchBalance();
    });

    return () => {
      cancelled = true;
    };
  }, [open, fetchBalance]);

  const remainingBalanceInCents =
    balanceInCents !== null ? balanceInCents - totalProductPriceInCents : null;

  return (
    <>
      <AddBalanceModal
        open={isAddBalanceOpen}
        onClose={() => setIsAddBalanceOpen(false)}
        fetchBalance={fetchBalance}
        suggestedValue={suggestedValue}
      />

      <BottomModal
        open={open}
        onClose={onClose}
        className="flex items-center justify-center"
        header={<ModalHeader title="Confira seu saldo" onClose={onClose} />}
        footer={
          <div className="relative flex">
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => setModalContent("choose-payment-method-store")}
                className="mr-[6px] flex h-12 w-12 items-center justify-center rounded-l-[48px] rounded-r-lg bg-[#051051d3]"
              >
                <ChevronLeft className="h-6 w-6 text-white" />
              </button>
            </div>
            <button
              type="button"
              disabled={loadingBalance}
              onClick={() => {
                const missing =
                  remainingBalanceInCents !== null && remainingBalanceInCents < 0
                    ? Math.abs(remainingBalanceInCents) / 100
                    : null;
                setSuggestedValue(missing);
                onClose();
                setIsAddBalanceOpen(true);
              }}
              className="w-full rounded-l-md rounded-r-[24px] bg-[#00A3E9] px-4 py-3.5 text-sm font-bold text-white uppercase disabled:opacity-60"
            >
              Adicionar Saldo
            </button>
            <div className="arrow" aria-hidden>
              <span />
              <span />
            </div>
          </div>
        }
      >
        <div className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between">
            <p className="text-gray-600">Saldo atual:</p>
            <p className="text-gray-900">
              {balanceInCents !== null
                ? formatCents(balanceInCents)
                : "Carregando..."}
            </p>
          </div>
          <div className="flex justify-between">
            <p className="text-gray-600">Pedido atual:</p>
            <p className="text-gray-900">{totalProductPriceFormatted}</p>
          </div>
          <div className="mx-auto my-2 h-[0.8px] w-32 rounded-sm bg-gray-300" />
          <div className="flex justify-between">
            <p className="text-gray-600">Saldo após leitura da ficha:</p>
            <p
              className={
                remainingBalanceInCents !== null && remainingBalanceInCents < 0
                  ? "font-medium text-red-500"
                  : "font-medium text-gray-900"
              }
            >
              {remainingBalanceInCents !== null
                ? formatCents(remainingBalanceInCents)
                : "..."}
            </p>
          </div>
          {remainingBalanceInCents !== null && remainingBalanceInCents < 0 ? (
            <p className="mt-3 text-center text-sm font-bold tracking-wide text-red-600 uppercase">
              Saldo insuficiente
            </p>
          ) : null}
        </div>
      </BottomModal>
    </>
  );
}
