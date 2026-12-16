import { useState } from "react";
import { ChevronLeft, X } from "lucide-react";
import { toast } from "@/shared/lib/toast";
import { BottomModal } from "@/shared/ui/BottomModal";
import { ModalHeader } from "@/shared/ui/ModalHeader";
import { useApolloClient } from "@apollo/client/react";
import type { AddCardFormValues } from "@/shared/api/tap/types";
import { formatCpf, isValidCpf } from "@/shared/lib/cpf";
import { useAuthStore } from "@/features/auth/model/auth.store";
import {
  addCreditCard,
  fetchCardTokenizationSession,
  mapTokenizedCard,
  tokenizeCard,
} from "../api/wallet.client";
import { usePaymentStore } from "../model/payment.store";

type Props = {
  open: boolean;
  onClose: () => void;
};

const empty: AddCardFormValues = {
  cardNumber: "",
  cardDate: "",
  cardCvv: "",
  cardHolderName: "",
};

function validate(v: AddCardFormValues) {
  const e: Partial<Record<keyof AddCardFormValues, string>> = {};
  if (!/^\d{16}$/.test(v.cardNumber)) {
    e.cardNumber = "Número do cartão deve ter 16 dígitos";
  }
  if (!/^\d{2}\/\d{2}$/.test(v.cardDate)) {
    e.cardDate = "Formato inválido (MM/AA)";
  } else {
    const [month, year] = v.cardDate.split("/").map(Number);
    const now = new Date();
    const cy = now.getFullYear() % 100;
    const cm = now.getMonth() + 1;
    if (
      !month ||
      !year ||
      month < 1 ||
      month > 12 ||
      year < cy ||
      (year === cy && month < cm)
    ) {
      e.cardDate = "Data inválida ou expirada";
    }
  }
  if (!/^\d{3,4}$/.test(v.cardCvv)) e.cardCvv = "CVV inválido";
  if (!v.cardHolderName.trim()) e.cardHolderName = "Campo obrigatório";
  return e;
}

function formatCardNumber(value: string) {
  return value.match(/.{1,4}/g)?.join(" ") ?? value;
}

export function AddCardModal({ open, onClose }: Props) {
  const token = useAuthStore((s) => s.session?.token);
  const storedDocument = useAuthStore((s) => s.session?.document ?? "");
  const setCard = usePaymentStore((s) => s.setCard);
  const setModalContent = usePaymentStore((s) => s.setModalContent);
  const client = useApolloClient();

  const [values, setValues] = useState(empty);
  const [taxpayerId, setTaxpayerId] = useState(storedDocument);
  const [errors, setErrors] = useState<
    Partial<Record<keyof AddCardFormValues | "taxpayerId", string>>
  >({});
  const [loading, setLoading] = useState(false);

  const [syncedDocument, setSyncedDocument] = useState(storedDocument);
  if (storedDocument !== syncedDocument) {
    setSyncedDocument(storedDocument);
    if (storedDocument) setTaxpayerId(storedDocument);
  }

  function set<K extends keyof AddCardFormValues>(
    key: K,
    value: AddCardFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Partial<Record<keyof AddCardFormValues | "taxpayerId", string>> =
      validate(values);
    const digits = taxpayerId.replace(/\D/g, "");
    if (!/^\d{11}$/.test(digits) || !isValidCpf(digits)) {
      errs.taxpayerId = "CPF inválido";
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    if (!token) {
      toast.error("Sessão inválida.");
      return;
    }

    setLoading(true);
    try {
      await toast.promiseWithSteps(
        async () => {
          const session = await fetchCardTokenizationSession(client);
          const tokenized = await tokenizeCard(session, values);
          const mapped = mapTokenizedCard(tokenized);
          const creditCard = await addCreditCard(client, {
            ...mapped,
            first4Digits: mapped.first4Digits || values.cardNumber.slice(0, 4),
            last4Digits: mapped.last4Digits || values.cardNumber.slice(-4),
            expirationMonth:
              mapped.expirationMonth || values.cardDate.slice(0, 2),
            expirationYear: mapped.expirationYear || values.cardDate.slice(3),
            holderName: mapped.holderName || values.cardHolderName,
            taxpayerId: digits,
          });
          setCard(creditCard);
          return creditCard;
        },
        {
          loading: [
            "Isso pode levar alguns segundos...",
            "Estamos processando seu cartão...",
            "Enviando uma cobrança de segurança...",
          ],
          success: "Sucesso!",
          error: "Não conseguimos cadastrar seu cartão 🤯",
          stepInterval: 4000,
        },
      );
      setValues(empty);
      setModalContent("authenticate-card-wallet");
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <BottomModal
      open={open}
      onClose={onClose}
      className="flex items-center justify-center"
      header={
        <ModalHeader
          title="Informe os dados do seu cartão"
          onClose={onClose}
        />
      }
      footer={
        <div className="relative flex">
          <button
            type="button"
            onClick={() => setModalContent("choose-payment-method-store")}
            className="mr-1.5 flex h-12 w-12 items-center justify-center rounded-l-[48px] rounded-r-lg bg-[#79003fd7]"
          >
            <ChevronLeft className="h-6 w-6 text-white" />
          </button>
          <button
            type="submit"
            form="add-card-form"
            disabled={loading}
            className="w-full flex-1 rounded-l-md rounded-r-3xl bg-brand py-3 text-sm font-bold text-white uppercase disabled:opacity-60"
          >
            {loading ? "..." : "salvar cartão"}
          </button>
          <div className="arrow" aria-hidden>
            <span />
            <span />
          </div>
        </div>
      }
    >
      <form id="add-card-form" onSubmit={onSubmit} className="space-y-4 pt-3 pb-4">
        <label className="block text-sm text-gray-800">Número do Cartão</label>
        <div className="relative">
          <input
            type="tel"
            maxLength={19}
            placeholder="0000 0000 0000 0000"
            className="h-12 w-full rounded-md border border-gray-200 px-3 pr-20 text-base text-gray-900"
            value={formatCardNumber(values.cardNumber)}
            onChange={(e) =>
              set("cardNumber", e.target.value.replace(/\D/g, "").slice(0, 16))
            }
          />
          {values.cardNumber ? (
            <button
              type="button"
              className="absolute top-1/2 right-16 -translate-y-1/2 p-1 text-gray-400"
              onClick={() => set("cardNumber", "")}
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
          <button
            type="button"
            className="absolute top-1/2 right-2 -translate-y-1/2 text-sm font-bold tracking-widest text-brand"
            onClick={async () => {
              const t = await navigator.clipboard.readText();
              set("cardNumber", t.replace(/\D/g, "").slice(0, 16));
            }}
          >
            COLAR
          </button>
        </div>
        {errors.cardNumber ? (
          <p className="text-sm text-red-500">{errors.cardNumber}</p>
        ) : null}

        <div className="flex gap-4">
          <div className="flex-1">
            <label className="block text-sm text-gray-800">
              Data de Validade
            </label>
            <input
              type="tel"
              maxLength={5}
              placeholder="MM/AA"
              className="mt-1 h-12 w-full rounded-md border border-gray-200 px-3 text-base text-gray-900"
              value={values.cardDate}
              onChange={(e) => {
                let v = e.target.value.replace(/\D/g, "");
                if (v.length >= 2) v = `${v.slice(0, 2)}/${v.slice(2, 4)}`;
                set("cardDate", v);
              }}
            />
            {errors.cardDate ? (
              <p className="text-sm text-red-500">{errors.cardDate}</p>
            ) : null}
          </div>
          <div className="flex-1">
            <label className="block text-sm text-gray-800">CVV</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              placeholder="123"
              className="mt-1 h-12 w-full rounded-md border border-gray-200 px-3 text-base text-gray-900"
              value={values.cardCvv}
              onChange={(e) =>
                set("cardCvv", e.target.value.replace(/\D/g, "").slice(0, 4))
              }
            />
            {errors.cardCvv ? (
              <p className="text-sm text-red-500">{errors.cardCvv}</p>
            ) : null}
          </div>
        </div>

        <label className="block text-sm text-gray-800">Nome no Cartão</label>
        <input
          type="text"
          placeholder="Nome como está no cartão"
          className="h-12 w-full rounded-md border border-gray-200 px-3 text-base text-gray-900 uppercase"
          value={values.cardHolderName}
          onChange={(e) => set("cardHolderName", e.target.value)}
        />
        {errors.cardHolderName ? (
          <p className="text-sm text-red-500">{errors.cardHolderName}</p>
        ) : null}

        <label className="block text-sm text-gray-800">CPF do titular</label>
        <input
          type="tel"
          inputMode="numeric"
          placeholder="000.000.000-00"
          className="h-12 w-full rounded-md border border-gray-200 px-3 text-base text-gray-900"
          value={formatCpf(taxpayerId)}
          onChange={(e) =>
            setTaxpayerId(e.target.value.replace(/\D/g, "").slice(0, 11))
          }
        />
        {errors.taxpayerId ? (
          <p className="text-sm text-red-500">{errors.taxpayerId}</p>
        ) : null}
      </form>
    </BottomModal>
  );
}
