import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePaymentStore } from "@/features/payment/model/payment.store";
import { useCartTotals } from "@/features/payment/model/use-cart-totals";

export function PaymentInfoCard() {
  const card = usePaymentStore((s) => s.card);
  const installments = usePaymentStore((s) => s.installments);
  const {
    totalProductPriceFormatted,
    totalPriceFormattedWithTax,
    finalPriceDividedByInstallmentsFormatted,
    getOurServiceFinalFormatted,
  } = useCartTotals();
  const [expanded, setExpanded] = useState(installments > 1);

  if (!card) return null;

  return (
    <button
      type="button"
      className="mt-4 w-full"
      onClick={() => setExpanded((v) => !v)}
    >
      <div className="flex w-full flex-col rounded-lg bg-white p-4 pb-0 shadow-sm">
        {expanded ? (
          <div className="w-full">
            <div className="flex w-full flex-row items-center justify-between">
              <span className="text-sm text-gray-700">Total em produtos</span>
              <span className="text-sm text-gray-700">
                {totalProductPriceFormatted}
              </span>
            </div>
            <div className="flex w-full flex-row items-center justify-between">
              <span className="text-sm text-gray-700">Juros</span>
              <span className="text-sm text-gray-700">
                {getOurServiceFinalFormatted}
              </span>
            </div>
            <div className="mb-4" />
          </div>
        ) : null}

        <div className="flex h-full w-full flex-col gap-2.5">
          <div className="flex w-full flex-row items-center justify-between">
            <span className="text-gray-800">Valor final da ficha</span>
            <span className="text-xl font-bold text-success">
              {totalPriceFormattedWithTax}
            </span>
          </div>
          <div className="flex w-full flex-row items-center justify-between">
            <span className="text-sm" />
            <span className="text-sm font-semibold text-gray-600">
              {installments}x de {finalPriceDividedByInstallmentsFormatted}
            </span>
          </div>
          <div className="h-px w-full bg-gray-300" />
          <div className="flex w-full flex-row items-center justify-between">
            <span className="font-bold text-gray-800">Cartão de Crédito</span>
            <span className="font-semibold text-gray-600">
              •••• {card.last4Digits}
            </span>
          </div>
        </div>

        <div className="flex w-full items-center justify-center gap-1">
          <ChevronDown
            className={cn(
              "mt-1 h-4 w-4 text-gray-600 transition-all duration-500 ease-in-out",
              expanded ? "rotate-180" : "",
            )}
          />
        </div>
      </div>
    </button>
  );
}
