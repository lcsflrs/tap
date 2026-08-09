import { useState } from "react";
import { Minus } from "lucide-react";
import { motion } from "motion/react";
import type { CatalogItem } from "@/entities/product/model/types";
import { useCartStore } from "@/features/cart";
import { cn } from "@/lib/utils";
import { SlidingNumber } from "./SlidingNumber";

type ProductCardProps = {
  item: CatalogItem;
};

export function ProductCard({ item }: ProductCardProps) {
  const quantity = useCartStore((s) => s.items[item.id]?.quantity ?? 0);
  const add = useCartStore((s) => s.add);
  const subtract = useCartStore((s) => s.subtract);
  const inCart = quantity > 0;

  const [heldQuantity, setHeldQuantity] = useState(quantity);
  if (quantity > 0 && heldQuantity !== quantity) {
    setHeldQuantity(quantity);
  }
  const displayQuantity = inCart ? quantity : heldQuantity;

  return (
    <article
      data-carousel-card
      className="catalog-card relative w-32 shrink-0 snap-start"
    >
      <div data-carousel-visual className="relative w-full origin-center pb-4">
        <div
          role="button"
          tabIndex={0}
          aria-label={`Adicionar ${item.name} ao carrinho`}
          onClick={() => add(item.id)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              add(item.id);
            }
          }}
          className={cn(
            "relative w-full cursor-pointer rounded-2xl bg-white p-4 pb-5 text-center shadow-md transition-shadow duration-300 ease-out",
            inCart && "shadow-[0_2px_8px_#2c6f0d]",
          )}
        >
          <motion.span
            layout
            aria-live="polite"
            aria-hidden={!inCart}
            initial={false}
            animate={{
              opacity: inCart ? 1 : 0,
              y: inCart ? 0 : -8,
            }}
            transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="catalog-card-text catalog-card-text--flag pointer-events-none absolute top-0 right-3 z-10 inline-flex min-h-8 min-w-6 items-center justify-center overflow-hidden rounded-b-full bg-sky-400 px-1.5 pt-1.5 pb-1 text-xs font-bold text-gray-800 shadow-[0_2px_4px_rgba(0,0,0,0.40)]"
          >
            <SlidingNumber value={displayQuantity} />
          </motion.span>

          <img
            src={`/products/${item.id}.png`}
            alt={item.name}
            className="mx-auto h-28 w-auto object-contain"
          />

          <div className="catalog-card-text subpixel-antialiased">
            <div className="mt-1 flex h-10 w-full items-center justify-center">
              <p className="line-clamp-2 text-sm font-semibold leading-5 text-gray-900">
                {item.name}
              </p>
            </div>
            <p className="mt-1 text-xs text-gray-500">{item.dose}</p>
            <p className="text-xs text-gray-500">{item.recipiente}</p>
            <p className="mt-3 text-sm font-semibold text-gray-900">{item.valor}</p>
          </div>
        </div>

        <button
          type="button"
          aria-label={`Remover ${item.name}`}
          tabIndex={inCart ? 0 : -1}
          disabled={!inCart}
          onClick={(event) => {
            event.stopPropagation();
            subtract(item.id);
          }}
          className={cn(
            "catalog-card-minus absolute bottom-0 left-1/2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-gray-900 text-white transition-opacity duration-300 ease-out",
            inCart
              ? "pointer-events-auto opacity-100"
              : "pointer-events-none opacity-0",
          )}
        >
          <Minus className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}
