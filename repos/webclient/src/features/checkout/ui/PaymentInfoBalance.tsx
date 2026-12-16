import { useEffect, useState } from "react";
import { toast } from "@/shared/lib/toast";
import { formatCents } from "@/shared/lib/format";
import { tapApi } from "@/shared/api/tap/tap-api";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { useCartTotals } from "@/features/payment/model/use-cart-totals";

export function PaymentInfoBalance() {
  const token = useAuthStore((s) => s.session?.token);
  const { totalProductPriceFormatted, totalProductPriceInCents } =
    useCartTotals();
  const [balanceInCents, setBalanceInCents] = useState<number | null>(null);

  useEffect(() => {
    if (!token) return;
    tapApi
      .getWalletInfo(token)
      .then((r) => setBalanceInCents(r.balance ?? 0))
      .catch(() => {
        setBalanceInCents(0);
        toast.error("Não foi possível carregar seu saldo.");
      });
  }, [token]);

  const remaining =
    balanceInCents !== null ? balanceInCents - totalProductPriceInCents : null;

  return (
    <div className="mt-4 w-full rounded-lg bg-white p-4 shadow-sm">
      <div className="flex w-full flex-col gap-2.5">
        <div className="flex w-full flex-row items-center justify-between">
          <span className="text-sm text-gray-600">Saldo atual</span>
          <span className="text-base font-medium text-success">
            {balanceInCents !== null
              ? formatCents(balanceInCents)
              : "Carregando..."}
          </span>
        </div>
        <div className="mt-1 flex w-full flex-row items-center justify-between">
          <span className="text-sm text-gray-600">Pedido atual</span>
          <span className="text-base font-semibold text-gray-800">
            {totalProductPriceFormatted}
          </span>
        </div>
        <div className="my-1 flex justify-center">
          <div className="h-px w-32 rounded-sm bg-gray-300" />
        </div>
        <div className="mb-1 flex w-full flex-row items-center justify-between">
          <span className="text-sm text-gray-600">
            Saldo após leitura da ficha
          </span>
          <span className="font-semibold text-gray-600">
            {remaining !== null ? formatCents(remaining) : "..."}
          </span>
        </div>
      </div>
    </div>
  );
}
