import { Minus, Plus, Trash2 } from "lucide-react";
import type { CatalogItem } from "@/entities/product/model/types";
import { formatCentsToBrl, parseBrlToCents } from "../lib/money";
import { useCartStore } from "../model/cart.store";

type CartLineItemProps = {
  product: CatalogItem;
  quantity: number;
};

export function CartLineItem({ product, quantity }: CartLineItemProps) {
  const add = useCartStore((s) => s.add);
  const subtract = useCartStore((s) => s.subtract);
  const remove = useCartStore((s) => s.remove);

  const unitCents = parseBrlToCents(product.valor);
  const lineCents = unitCents * quantity;

  return (
    <li className="flex gap-3 border-b border-gray-100 py-3 last:border-b-0">
      <img
        src={`/products/${product.id}.png`}
        alt=""
        className="h-16 w-16 shrink-0 object-contain"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-2 text-left">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-gray-900">
              {product.name}
            </p>
            <p className="text-xs text-gray-500">
              {product.dose} · {product.recipiente}
            </p>
            <p className="mt-0.5 text-xs text-gray-500">
              {formatCentsToBrl(unitCents)} un.
            </p>
          </div>
          <p className="shrink-0 text-sm font-semibold text-gray-900">
            {formatCentsToBrl(lineCents)}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-gray-50 p-0.5">
            <button
              type="button"
              aria-label={`Diminuir ${product.name}`}
              onClick={() => subtract(product.id)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-700 transition-colors hover:bg-white"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span
              aria-live="polite"
              className="min-w-6 text-center text-sm font-semibold tabular-nums text-gray-900"
            >
              {quantity}
            </span>
            <button
              type="button"
              aria-label={`Aumentar ${product.name}`}
              onClick={() => add(product.id)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-700 transition-colors hover:bg-white"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            aria-label={`Remover ${product.name} do carrinho`}
            onClick={() => remove(product.id)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </li>
  );
}
