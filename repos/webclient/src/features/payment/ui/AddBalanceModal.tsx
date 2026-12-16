import { useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { toast } from "@/shared/lib/toast";
import { BottomModal } from "@/shared/ui/BottomModal";
import { ModalHeader } from "@/shared/ui/ModalHeader";
import { tapApi } from "@/shared/api/tap/tap-api";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { usePaymentStore } from "../model/payment.store";

type Props = {
  open: boolean;
  onClose: () => void;
  fetchBalance: () => Promise<void>;
  suggestedValue?: number | null;
};

export function AddBalanceModal({
  open,
  onClose,
  fetchBalance,
  suggestedValue,
}: Props) {
  const token = useAuthStore((s) => s.session?.token);
  const setModalContent = usePaymentStore((s) => s.setModalContent);
  const openPayment = usePaymentStore((s) => s.openModal);

  const [balanceOverride, setBalanceOverride] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pixPayload, setPixPayload] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestedCents =
    suggestedValue && suggestedValue > 0
      ? String(Math.round(suggestedValue * 100))
      : "";
  const balance = balanceOverride ?? suggestedCents;

  function formatCurrency(value: string) {
    if (!value) return "R$ 0,00";
    return `R$ ${(Number(value) / 100).toFixed(2).replace(".", ",")}`;
  }

  function resetLocal() {
    setBalanceOverride(null);
    setPixPayload(null);
  }

  async function handleGenerateQRCode() {
    const reais = Number(balance) / 100;
    if (!reais || reais <= 0) {
      toast.warning("Por favor, adicione um valor antes de continuar.");
      return;
    }
    if (!token) {
      toast.error("Sessão inválida.");
      return;
    }

    setLoading(true);
    try {
      const transaction = await tapApi.createPixTransaction(
        token,
        Math.round(reais * 100),
      );
      const qr =
        transaction.copyPaste ??
        transaction.qrCode ??
        transaction.qrcode ??
        JSON.stringify(transaction);
      setPixPayload(String(qr));
      setBalanceOverride("");
      toast.success("QR Code gerado com sucesso");
      void fetchBalance();
    } catch {
      toast.error("Erro ao gerar QR Code");
    } finally {
      setLoading(false);
    }
  }

  function handleBack() {
    resetLocal();
    onClose();
    setModalContent("insufficient-balance");
    openPayment("insufficient-balance");
  }

  return (
    <BottomModal
      open={open}
      onClose={() => {
        resetLocal();
        onClose();
      }}
      className="flex items-center justify-center"
      header={
        <ModalHeader
          title="Adicionar saldo"
          onClose={() => {
            resetLocal();
            onClose();
          }}
        />
      }
      footer={
        <div className="relative flex">
          <button
            type="button"
            onClick={handleBack}
            className="mr-[6px] flex h-12 w-12 items-center justify-center rounded-l-[48px] rounded-r-lg bg-[#051051d3]"
          >
            <ChevronLeft className="h-6 w-6 text-white" />
          </button>
          <button
            type="button"
            onClick={handleGenerateQRCode}
            disabled={loading}
            className="w-full rounded-l-md rounded-r-[24px] bg-[#00A3E9] py-3 text-sm font-bold text-white uppercase transition-colors hover:bg-[#0091cf] disabled:opacity-60"
          >
            {loading ? "Adicionando..." : "Adicionar Saldo"}
          </button>
          <div className="arrow" aria-hidden>
            <span />
            <span />
          </div>
        </div>
      }
    >
      <div className="m-4">
        <div className="relative flex items-center">
          <button
            type="button"
            onClick={() => setBalanceOverride("")}
            disabled={!balance || balance === "0"}
            className={`absolute left-2 rounded px-3 py-1 text-sm font-medium transition-colors ${
              !balance || balance === "0"
                ? "cursor-not-allowed text-gray-400"
                : "cursor-pointer text-gray-600"
            }`}
          >
            LIMPAR
          </button>
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            className="w-full rounded-lg border border-gray-300 bg-gray-100 p-3 pl-24 text-right text-2xl font-semibold text-gray-900"
            placeholder="R$ 0,00"
            value={formatCurrency(balance)}
            onChange={(e) =>
              setBalanceOverride(e.target.value.replace(/\D/g, ""))
            }
          />
        </div>
        {pixPayload ? (
          <div className="mt-4 rounded-lg bg-gray-50 p-3 text-left">
            <p className="mb-2 text-sm font-medium text-gray-800">
              PIX copia e cola
            </p>
            <p className="break-all text-xs text-gray-600">{pixPayload}</p>
            <button
              type="button"
              className="mt-2 text-sm font-semibold text-[#00A3E9]"
              onClick={async () => {
                await navigator.clipboard.writeText(pixPayload);
                toast.success("Copiado!");
              }}
            >
              Copiar
            </button>
          </div>
        ) : null}
      </div>
    </BottomModal>
  );
}
