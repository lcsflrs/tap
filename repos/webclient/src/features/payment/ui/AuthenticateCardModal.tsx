import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { toast } from "@/shared/lib/toast";
import { useApolloClient } from "@apollo/client/react";
import { BottomModal } from "@/shared/ui/BottomModal";
import { ModalHeader } from "@/shared/ui/ModalHeader";
import { env } from "@/shared/config/env";
import { authenticateCard } from "../api/wallet.client";
import { usePaymentStore } from "../model/payment.store";

type Props = {
  open: boolean;
  onClose: () => void;
};

function graphqlErrorMessage(err: unknown): string {
  if (typeof err !== "object" || err === null) return "";
  const candidate = err as {
    message?: string;
    graphQLErrors?: Array<{ message?: string }>;
  };
  return (
    candidate.graphQLErrors?.[0]?.message ?? candidate.message ?? ""
  );
}

function remainingAttemptsFromMessage(message: string): number | null {
  const match = message.match(/remainingAttempts:\s*(\d+)/i);
  if (!match) return null;
  return Number(match[1]);
}

function invalidAmountCopy(remaining: number | null): string {
  if (remaining === 1) return "Valor inválido. Resta 1 tentativa.";
  if (remaining != null) {
    return `Valor inválido. Restam ${remaining} tentativas.`;
  }
  return "Valor inválido";
}

export function AuthenticateCardModal({ open, onClose }: Props) {
  const card = usePaymentStore((s) => s.card);
  const setCard = usePaymentStore((s) => s.setCard);
  const setCards = usePaymentStore((s) => s.setCards);
  const setModalContent = usePaymentStore((s) => s.setModalContent);
  const client = useApolloClient();

  const [cents, setCents] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const display = `R$ ${(Number(cents || 0) / 100).toFixed(2).replace(".", ",")}`;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!card) return;
    setLoading(true);
    setError("");
    try {
      const creditCards = await authenticateCard(client, {
        centsAmount: Number(cents.replace(/\D/g, "")),
        cardId: card.id,
      });
      if (creditCards) setCards(creditCards);
      toast.success("Cartão adicionado!");
      setCents("");
      setModalContent("confirm-payment-method");
    } catch (err: unknown) {
      const message = graphqlErrorMessage(err);
      const expired = /expired/i.test(message);
      const locked =
        /blocked/i.test(message) ||
        /too many/i.test(message) ||
        (err as { status?: number }).status === 429;
      if (expired) {
        toast.error("Tempo esgotado. Cadastre o cartão de novo.");
        setCard(null);
        setModalContent("addCard");
      } else if (locked) {
        toast.error("Cartão bloqueado após 3 tentativas. Cadastre de novo.");
        setCard(null);
        setModalContent("addCard");
      } else if (
        /invalid authentication amount/i.test(message) ||
        /valor inválido/i.test(message)
      ) {
        setError(invalidAmountCopy(remainingAttemptsFromMessage(message)));
      } else {
        toast.error("Falha ao autenticar cartão.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <BottomModal
      open={open}
      onClose={onClose}
      className="flex items-center justify-center"
      header={<ModalHeader title="Leia com atenção" onClose={onClose} />}
      footer={
        <div className="relative flex">
          <button
            type="button"
            onClick={() => setModalContent("addCard")}
            className="mr-1.5 flex h-12 w-12 items-center justify-center rounded-l-[48px] rounded-r-lg bg-[#79003fd7]"
          >
            <ChevronLeft className="h-6 w-6 text-white" />
          </button>
          <button
            type="submit"
            form="auth-card-form"
            disabled={loading}
            className="w-full flex-1 rounded-l-md rounded-r-3xl bg-brand py-3 text-sm font-bold text-white uppercase disabled:opacity-60"
          >
            confirmar valor
          </button>
          <div className="arrow" aria-hidden>
            <span />
            <span />
          </div>
        </div>
      }
    >
      <form id="auth-card-form" onSubmit={onSubmit}>
        <p className="mt-4 text-justify text-sm text-gray-800">
          Uma <strong>cobrança aleatória</strong> foi enviada para o seu cartão
          (final {card?.last4Digits}) e será <strong>estornada</strong> em
          alguns minutos.
          <br />
          <strong>Para garantir sua segurança</strong>, confira na sua fatura e
          insira o <strong>valor exato</strong> dessa cobrança. Você tem{" "}
          <strong>15 minutos</strong> e <strong>3 tentativas</strong> para
          confirmar.
        </p>
        {env.isTapProd ? null : (
          <p className="mt-2 text-sm text-gray-600">
            Em desenvolvimento o valor é <strong>R$ 1,00</strong>.
          </p>
        )}
        <input
          className="mt-4 h-12 max-w-[200px] rounded-md border border-gray-200 px-3 text-right text-gray-900"
          inputMode="numeric"
          placeholder="R$ 0,00"
          value={display}
          onChange={(e) => setCents(e.target.value.replace(/\D/g, ""))}
        />
        {error ? <p className="mt-2 text-sm text-red-500">{error}</p> : null}
      </form>
    </BottomModal>
  );
}
