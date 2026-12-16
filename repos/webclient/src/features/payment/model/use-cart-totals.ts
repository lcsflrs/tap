import { useCatalogStore } from "@/entities/product/model/catalog.store";
import { useCartStore } from "@/features/cart/model/cart.store";
import { parseBrlToCents } from "@/features/cart/lib/money";
import { usePaymentStore } from "@/features/payment/model/payment.store";
import { formatCents, getMoneyFormatted } from "@/shared/lib/format";
import {
  getInterestValue,
  getTotalByInstallments,
} from "@/shared/lib/installments";

export function useCartTotals() {
  const items = useCartStore((s) => s.items);
  const getById = useCatalogStore((s) => s.getById);
  const installments = usePaymentStore((s) => s.installments);

  const lines = Object.values(items);

  const totalProductPriceInCents = lines.reduce((sum, line) => {
    const product = getById(line.productId);
    if (!product) return sum;
    return sum + parseBrlToCents(product.valor) * line.quantity;
  }, 0);

  const totalProductsPrice = totalProductPriceInCents / 100;
  const totalPriceWithTax = getTotalByInstallments(
    totalProductsPrice,
    installments,
  );
  const interestPrice = getInterestValue(totalProductsPrice, installments);
  const finalPriceDividedByInstallments = totalPriceWithTax / installments;

  return {
    lines,
    isEmpty: lines.length === 0,
    totalProductPriceInCents,
    totalProductsPrice,
    totalProductPriceFormatted: formatCents(totalProductPriceInCents),
    totalPriceWithTax,
    totalPriceFormattedWithTax: getMoneyFormatted(totalPriceWithTax),
    interestPrice,
    interestValueFormatted: getMoneyFormatted(interestPrice),
    getOurServiceFinalFormatted: getMoneyFormatted(
      Math.round((totalPriceWithTax - totalProductsPrice) * 100) / 100,
    ),
    finalPriceDividedByInstallmentsFormatted: getMoneyFormatted(
      finalPriceDividedByInstallments,
    ),
    getInstallmentsPrices: (n: number) =>
      getMoneyFormatted(getTotalByInstallments(totalProductsPrice, n) / n),
    shopProductList: lines.map((line) => ({
      shopProductId: Number(line.productId),
      quantity: line.quantity,
    })),
    spct: lines.map((line) => ({
      pId: Number(line.productId),
      qtt: line.quantity,
    })),
  };
}
