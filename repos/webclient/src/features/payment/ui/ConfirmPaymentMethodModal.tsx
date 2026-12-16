import { useEffect, useState } from "react";
import { Check, ChevronLeft, Banknote } from "lucide-react";
import { toast } from "@/shared/lib/toast";
import { useApolloClient } from "@apollo/client/react";
import { BottomModal } from "@/shared/ui/BottomModal";
import { ModalHeader } from "@/shared/ui/ModalHeader";
import { tapApi } from "@/shared/api/tap/tap-api";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { useShopStore } from "@/entities/shop/model/shop.store";
import { fetchDefaultCreditCard } from "../api/wallet.client";
import { usePaymentStore } from "../model/payment.store";
import { useCartTotals } from "../model/use-cart-totals";
import { ROUTES, navigateHash } from "@/app/routing/use-hash-route";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function ConfirmPaymentMethodModal({ open, onClose }: Props) {
  const token = useAuthStore((s) => s.session?.token);
  const actualShopId = useShopStore((s) => s.actualShopId);
  const card = usePaymentStore((s) => s.card);
  const installments = usePaymentStore((s) => s.installments);
  const setCard = usePaymentStore((s) => s.setCard);
  const setInstallments = usePaymentStore((s) => s.setInstallments);
  const setModalContent = usePaymentStore((s) => s.setModalContent);
  const setOrderId = usePaymentStore((s) => s.setOrderId);
  const setJwtToken = usePaymentStore((s) => s.setJwtToken);
  const setLoadingQrCode = usePaymentStore((s) => s.setLoadingQrCode);
  const setDefaultPaymentMethod = usePaymentStore(
    (s) => s.setDefaultPaymentMethod,
  );
  const { shopProductList, getInstallmentsPrices, isEmpty } = useCartTotals();
  const client = useApolloClient();

  const [loadingCards, setLoadingCards] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showInstallments, setShowInstallments] = useState(false);
  const [selectedInstallmentIndex, setSelectedInstallmentIndex] = useState(0);

  useEffect(() => {
    if (!open || !token) return;
    let cancelled = false;

    (async () => {
      setLoadingCards(true);
      try {
        const defaultCard = await fetchDefaultCreditCard(client);
        if (!cancelled) {
          if (defaultCard) setCard(defaultCard);
          else setModalContent("addCard");
        }
      } catch (error) {
        console.error(error);
        if (!cancelled) setModalContent("addCard");
      } finally {
        if (!cancelled) setLoadingCards(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, token, client, setCard, setModalContent]);

  function handleSelectInstallment(index: number) {
    setSelectedInstallmentIndex(index);
    setInstallments((index + 1) as 1 | 2 | 3);
    if (showInstallments) {
      if (index > 0) toast.info("Taxa de juros alterada.");
      setShowInstallments(false);
      return;
    }
    setShowInstallments(true);
  }

  function handleCloseModal() {
    setInstallments(1);
    setSelectedInstallmentIndex(0);
    setShowInstallments(false);
    onClose();
  }

  async function goToCheckout() {
    if (isEmpty) {
      onClose();
      return;
    }
    if (!token || !actualShopId) {
      toast.error("Sessão ou loja inválida.");
      return;
    }

    setLoading(true);
    try {
      const response = await tapApi.createOrder(token, {
        shopProductList,
        shopId: actualShopId,
        installments,
      });
      setJwtToken(response.jwtToken);
      setOrderId(String(response.orderId));
      setDefaultPaymentMethod("card");
      navigateHash(ROUTES.checkout);

      setTimeout(() => onClose(), 400);
      setTimeout(() => {
        setLoading(false);
        setLoadingQrCode(false);
      }, 1000);
    } catch (error) {
      console.error(error);
      toast.error(
        "Erro ao gerar ficha, talvez um dos produtos selecionados esteja indisponível",
      );
      setLoading(false);
      setLoadingQrCode(false);
    }
  }

  if (!open) return null;
  if (loadingCards || !card?.cardBrand) return null;

  return (
    <BottomModal
      open={open}
      onClose={handleCloseModal}
      className="flex items-center justify-center"
      header={
        <ModalHeader
          title={
            showInstallments
              ? "Defina o número de parcelas"
              : "Confirme o método de pagamento"
          }
          onClose={handleCloseModal}
        />
      }
      footer={
        <div className="relative flex">
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setModalContent("choose-payment-method-store")}
              className="mr-1.5 flex h-12 w-12 items-center justify-center rounded-l-[48px] rounded-r-lg bg-[#79003fd7]"
            >
              <ChevronLeft className="h-6 w-6 text-white" />
            </button>
          </div>
          <button
            type="button"
            onClick={goToCheckout}
            disabled={loading || loadingCards}
            className="w-full rounded-l-md rounded-r-3xl bg-brand px-4 py-3.5 text-sm font-bold text-white uppercase disabled:opacity-60"
          >
            {loading ? "Gerando..." : "Gerar Ficha"}
          </button>
          <div className="arrow" aria-hidden>
            <span />
            <span />
          </div>
        </div>
      }
    >
      <div>
        <button
          type="button"
          onClick={() => setModalContent("addCard")}
          className="relative flex w-full flex-row bg-gray-200 p-3"
        >
          <div className="flex h-full w-full flex-col gap-2.5">
            <p className="pb-0.5 text-md font-normal text-gray-600 lowercase">
              cartão de crédito · {card.cardBrand}
            </p>
            <div className="flex">
              <p className="text-base text-gray-600">
                • • • •<span className="ml-3">{card.last4Digits}</span>
              </p>
              <p className="ml-auto text-md font-medium text-gray-700 uppercase">
                Editar
              </p>
            </div>
          </div>
        </button>

        <div
          className={cn(
            "mb-4 flex w-full flex-col rounded-sm",
            !showInstallments ? "mt-2" : "mt-4 gap-2",
          )}
        >
          {Array.from({ length: 3 }).map((_, index) => {
            const selected = selectedInstallmentIndex === index;
            const visible = selected || showInstallments;
            if (!visible) return null;
            return (
              <button
                key={index}
                type="button"
                onClick={() => handleSelectInstallment(index)}
                className={cn(
                  "flex w-full items-center rounded-lg py-3 pr-4 pl-3 transition-all duration-300 ease-out",
                  selected ? "bg-brand" : "bg-gray-200",
                )}
              >
                <Banknote
                  className={cn(
                    "mr-2 h-4 w-4",
                    selected ? "text-white" : "text-black",
                  )}
                />
                <span
                  className={cn(
                    "text-sm font-medium",
                    selected ? "text-white" : "text-black",
                  )}
                >
                  {index + 1} parcela{index > 0 ? "s" : ""} de{" "}
                  {getInstallmentsPrices(index + 1)}
                </span>
                {selected ? (
                  <Check className="ml-auto h-4 w-4 text-white" />
                ) : null}
              </button>
            );
          })}
        </div>

        {!showInstallments ? (
          <p className="text-center text-sm text-gray-700">
            <strong>Nenhuma</strong> compra é realizada ao{" "}
            <strong>gerar</strong> ficha
          </p>
        ) : (
          <p className="text-center text-sm text-gray-700">
            O valor dos <strong>juros</strong> varia de acordo com o{" "}
            <strong>número de parcelas</strong>
          </p>
        )}
      </div>
    </BottomModal>
  );
}
