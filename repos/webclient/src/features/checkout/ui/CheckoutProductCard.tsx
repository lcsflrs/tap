import { getMoneyFormatted } from "@/shared/lib/format";
import { parseBrlToCents } from "@/features/cart/lib/money";
import type { CatalogItem } from "@/entities/product/model/types";

type Props = {
  product: CatalogItem;
  quantity: number;
};

export function CheckoutProductCard({ product, quantity }: Props) {
  const unit = parseBrlToCents(product.valor) / 100;

  return (
    <div className="flex flex-row rounded-lg bg-white p-3 shadow-sm">
      <div className="flex w-full flex-col justify-between">
        <div className="flex flex-col">
          <h4 className="!m-0 text-lg !font-bold !text-gray-700">
            {product.name}
          </h4>
          <span className="text-sm text-gray-500">
            {product.categoryId} — {product.dose}
          </span>
        </div>
        <div className="mt-2 flex flex-row items-center justify-between">
          <span className="text-xl text-gray-800">{quantity} un.</span>
          <span className="text-2xl font-bold text-success">
            {getMoneyFormatted(unit * quantity)}
          </span>
        </div>
      </div>
    </div>
  );
}
