import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "@/shared/lib/toast";
import { BottomModal } from "@/shared/ui/BottomModal";
import { ModalHeader } from "@/shared/ui/ModalHeader";
import { formatCpf, formatPhone, isValidCpf } from "@/shared/lib/cpf";
import { tapApi } from "@/shared/api/tap/tap-api";
import { useAuthStore } from "../model/auth.store";
import { usePaymentStore } from "@/features/payment/model/payment.store";

type PendentDataModalProps = {
  open: boolean;
  onClose: () => void;
};

export function PendentDataModal({ open, onClose }: PendentDataModalProps) {
  const token = useAuthStore((s) => s.session?.token);
  const completePendentData = useAuthStore((s) => s.completePendentData);
  const openPayment = usePaymentStore((s) => s.openModal);

  const [document, setDocument] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{ document?: string; phone?: string }>(
    {},
  );
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: typeof errors = {};
    if (!/^\d{11}$/.test(document)) nextErrors.document = "CPF deve ter 11 dígitos";
    else if (!isValidCpf(document)) nextErrors.document = "CPF inválido";
    if (!/^\d{11}$/.test(phone)) nextErrors.phone = "Telefone deve ter 11 dígitos";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (!token) {
      toast.error("Sessão inválida.");
      return;
    }

    setLoading(true);
    try {
      await tapApi.submitPendentData(token, { document, phone });
      completePendentData(document);
      onClose();
      openPayment();
    } catch (error) {
      console.error(error);
      toast.error("Não foi possível concluir o cadastro.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <BottomModal
      open={open}
      onClose={onClose}
      className="flex items-center justify-center"
      header={<ModalHeader title="Conclua seu cadastro" />}
      footer={
        <div className="relative flex">
          <form onSubmit={onSubmit} className="flex-1">
            <button
              type="submit"
              disabled={loading}
              className="anim-bg-gradient w-full rounded-3xl px-4 py-3.5 text-sm font-bold text-white uppercase disabled:opacity-60"
            >
              {loading ? "Cadastrando..." : "Cadastrar"}
            </button>
          </form>
          <div className="arrow" aria-hidden>
            <span />
            <span />
          </div>
        </div>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4 pt-3">
        <label className="block text-sm font-medium text-gray-800">CPF</label>
        <div className="relative">
          <input
            type="tel"
            inputMode="numeric"
            maxLength={14}
            placeholder="000.000.000-00"
            className="h-12 w-full rounded-md border border-gray-200 px-3 pr-8 text-base text-gray-900"
            value={formatCpf(document)}
            onChange={(e) =>
              setDocument(e.target.value.replace(/\D/g, "").slice(0, 11))
            }
          />
          {document ? (
            <button
              type="button"
              aria-label="Limpar CPF"
              className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
              onClick={() => setDocument("")}
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        {errors.document ? (
          <p className="text-sm text-red-500">{errors.document}</p>
        ) : null}

        <label className="block text-sm font-medium text-gray-800">
          Celular
        </label>
        <div className="relative">
          <input
            type="tel"
            inputMode="tel"
            maxLength={15}
            placeholder="(00) 00000-0000"
            className="h-12 w-full rounded-md border border-gray-200 px-3 pr-8 text-base text-gray-900"
            value={formatPhone(phone)}
            onChange={(e) =>
              setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))
            }
          />
          {phone ? (
            <button
              type="button"
              aria-label="Limpar telefone"
              className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
              onClick={() => setPhone("")}
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        {errors.phone ? (
          <p className="text-sm text-red-500">{errors.phone}</p>
        ) : null}

        <p className="mt-4 text-justify text-sm text-gray-700">
          <strong>Dados importantes em caso de estorno</strong>
        </p>
      </form>
    </BottomModal>
  );
}
