import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useCatalogStore } from "@/entities/product/model/catalog.store";
import { formatCentsToBrl, parseBrlToCents } from "../lib/money";
import { useCartStore } from "../model/cart.store";
import { CartLineItem } from "./CartLineItem";

/** Panel only — parent stacks this above the catalog footer (no bottom gap). */
export function CartSheet() {
  const isOpen = useCartStore((s) => s.isOpen);
  const closeCart = useCartStore((s) => s.closeCart);
  const items = useCartStore((s) => s.items);
  const clear = useCartStore((s) => s.clear);
  const getById = useCatalogStore((s) => s.getById);

  const lines = Object.values(items);
  const totalQuantity = lines.reduce((sum, line) => sum + line.quantity, 0);

  const totalCents = lines.reduce((sum, line) => {
    const product = getById(line.productId);
    if (!product) return sum;
    return sum + parseBrlToCents(product.valor) * line.quantity;
  }, 0);

  useEffect(() => {
    if (!isOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeCart();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, closeCart]);

  useEffect(() => {
    if (isOpen && totalQuantity === 0) closeCart();
  }, [isOpen, totalQuantity, closeCart]);

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.aside
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-sheet-title"
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", stiffness: 420, damping: 36, mass: 0.9 }}
          className="flex max-h-[min(70svh,32rem)] w-full flex-col rounded-t-3xl bg-white"
        >
          <div className="shrink-0 border-b border-gray-100 px-5 pt-3 pb-3">
            <div
              aria-hidden
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-gray-200"
            />
            <div className="flex items-center justify-between gap-3">
              <div className="text-left">
                <h2
                  id="cart-sheet-title"
                  className="!m-0 text-lg !font-semibold !text-gray-900"
                >
                  Carrinho
                </h2>
                <p className="text-xs text-gray-500">
                  {totalQuantity} {totalQuantity === 1 ? "item" : "itens"}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {totalQuantity > 0 ? (
                  <button
                    type="button"
                    onClick={clear}
                    className="rounded-full px-3 py-1.5 text-xs font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
                  >
                    Limpar
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-label="Fechar"
                  onClick={closeCart}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          <ul className="min-h-0 flex-1 overflow-y-auto px-5">
            {lines.map((line) => {
              const product = getById(line.productId);
              if (!product) return null;
              return (
                <CartLineItem
                  key={line.productId}
                  product={product}
                  quantity={line.quantity}
                />
              );
            })}
          </ul>

          <div className="shrink-0 border-t border-gray-100 px-5 py-4">
            <div className="flex items-baseline justify-between gap-3 text-left">
              <span className="text-sm text-gray-500">Total</span>
              <span className="text-xl font-semibold tabular-nums text-gray-900">
                {formatCentsToBrl(totalCents)}
              </span>
            </div>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
