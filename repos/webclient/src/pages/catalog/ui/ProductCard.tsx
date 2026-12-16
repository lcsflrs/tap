import { useRef, useState } from "react";
import { Minus } from "lucide-react";
import { motion } from "motion/react";
import type { CatalogItem } from "@/entities/product/model/types";
import { useCartStore } from "@/features/cart";
import { cn } from "@/lib/utils";
import { useStaggeredFade } from "../lib/use-staggered-fade";
import { SlidingNumber } from "./SlidingNumber";

type ProductCardProps = {
  item: CatalogItem;
  /** Order within the section (0-based) for entrance stagger. */
  index: number;
};

export function ProductCard({ item, index }: ProductCardProps) {
  const fade = useStaggeredFade(index, 100);
  const quantity = useCartStore((s) => s.items[item.id]?.quantity ?? 0);
  const add = useCartStore((s) => s.add);
  const subtract = useCartStore((s) => s.subtract);
  const inCart = quantity > 0;

  const [heldQuantity, setHeldQuantity] = useState(quantity);
  const cardRef = useRef<HTMLDivElement>(null);
  const rippleRef = useRef<HTMLSpanElement>(null);

  if (quantity > 0 && heldQuantity !== quantity) {
    setHeldQuantity(quantity);
  }
  const displayQuantity = inCart ? quantity : heldQuantity;

  function playRipple(clientX: number, clientY: number) {
    const card = cardRef.current;
    const ripple = rippleRef.current;
    if (!card || !ripple) return;

    const rect = card.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const size = Math.max(rect.width, rect.height) * 2;

    ripple.style.setProperty("--ripple-x", `${x}px`);
    ripple.style.setProperty("--ripple-y", `${y}px`);
    ripple.style.setProperty("--ripple-size", `${size}px`);
    ripple.classList.remove("catalog-card-ripple--active");
    void ripple.offsetWidth;
    ripple.classList.add("catalog-card-ripple--active");
  }

  return (
    <div
      className={cn(
        "product-entrance shrink-0 snap-start",
        fade && "product-card-fade-in",
      )}
    >
      <article
        data-carousel-card
        className="catalog-card relative w-32 origin-center will-change-transform"
      >
        <div
          ref={cardRef}
          role="button"
          tabIndex={0}
          aria-label={`Adicionar ${item.name} ao carrinho`}
          onClick={(event) => {
            playRipple(event.clientX, event.clientY);
            add(item.id);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              const rect = cardRef.current?.getBoundingClientRect();
              if (rect) {
                playRipple(
                  rect.left + rect.width / 2,
                  rect.top + rect.height / 2,
                );
              }
              add(item.id);
            }
          }}
          className={cn(
            "relative flex cursor-pointer flex-col items-center overflow-hidden rounded-2xl bg-white p-4 text-center shadow-md transition-[transform,box-shadow] duration-300 ease-out",
            inCart && "scale-[1.02] shadow-[0_2px_8px_#2c6f0d]",
          )}
        >
          <span
            ref={rippleRef}
            aria-hidden
            className="catalog-card-ripple"
          />

          <motion.span
            layout
            aria-live="polite"
            aria-hidden={!inCart}
            initial={false}
            animate={{
              opacity: inCart ? 1 : 0,
              y: inCart ? 0 : -8,
              scale: inCart ? 1 : 0.9,
            }}
            transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="pointer-events-none absolute top-0 right-3 z-10 inline-flex min-h-8 min-w-6 items-center justify-center overflow-hidden rounded-b-full bg-sky-400 px-1.5 pt-1.5 pb-1 text-xs font-bold text-gray-800 shadow-[0_2px_4px_rgba(0,0,0,0.40)]"
          >
            <SlidingNumber value={displayQuantity} />
          </motion.span>

          <img
            src={`/products/${item.id}.png`}
            alt={item.name}
            className="mb-3 h-28 w-auto object-contain"
          />
          <div className="flex h-10 w-full items-center justify-center">
            <p className="line-clamp-2 text-sm font-semibold leading-5 text-gray-900">
              {item.name}
            </p>
          </div>
          <p className="mt-1 text-xs text-gray-500">{item.dose}</p>
          <p className="text-xs text-gray-500">{item.recipiente}</p>
          <p className="mt-3 text-sm font-semibold text-gray-900">{item.valor}</p>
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
            "absolute -bottom-5 left-1/2 z-10 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border border-gray-200 bg-gray-900 text-white transition-all duration-300 ease-out",
            inCart
              ? "pointer-events-auto scale-100 opacity-85"
              : "pointer-events-none scale-90 opacity-0",
          )}
        >
          <Minus className="h-4 w-4" />
        </button>
      </article>
    </div>
  );
}
