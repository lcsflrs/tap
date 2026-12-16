import { useId, useRef } from "react";
import { useCarouselEmphasis } from "../lib/use-carousel-emphasis";
import { useStaggeredFade } from "../lib/use-staggered-fade";
import type { CatalogItem } from "@/entities/product/model/types";
import { cn } from "@/lib/utils";
import { CarouselDots } from "./CarouselDots";
import { ProductCard } from "./ProductCard";
import "./product-carousel.css";

type ProductCarouselProps = {
  title: string;
  items: CatalogItem[];
  /** Category order (0-based) for section entrance stagger. */
  index: number;
};

export function ProductCarousel({ title, items, index }: ProductCarouselProps) {
  const titleId = useId();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dotsRef = useRef<HTMLDivElement>(null);
  const fade = useStaggeredFade(index, 250);

  useCarouselEmphasis(scrollerRef, dotsRef);

  return (
    <section
      aria-labelledby={titleId}
      className={cn("product-entrance", fade && "product-card-fade-in")}
    >
      <h2 id={titleId} className="catalog-carousel-title">
        {title}
      </h2>
      <div className="catalog-scroller-wrap">
        <div
          ref={scrollerRef}
          className="catalog-scroller flex items-center gap-6 overflow-x-auto snap-x snap-mandatory scroll-pl-4 scroll-pr-4 pt-4 pb-12 pl-4 pr-24"
        >
          {items.map((item, itemIndex) => (
            <ProductCard
              key={`${item.id}-${itemIndex}`}
              item={item}
              index={itemIndex}
            />
          ))}
        </div>
      </div>
      <CarouselDots count={items.length} dotsRef={dotsRef} />
    </section>
  );
}
