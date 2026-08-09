import { useRef } from "react";
import { useCarouselEmphasis } from "../lib/use-carousel-emphasis";
import type { CatalogItem } from "@/entities/product/model/types";
import { CarouselDots } from "./CarouselDots";
import { ProductCard } from "./ProductCard";
import "./product-carousel.css";

type ProductCarouselProps = {
  items: CatalogItem[];
};

export function ProductCarousel({ items }: ProductCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dotsRef = useRef<HTMLDivElement>(null);

  useCarouselEmphasis(scrollerRef, dotsRef);

  return (
    <div>
      <div
        ref={scrollerRef}
        className="catalog-scroller flex items-center gap-6 overflow-x-auto snap-x snap-mandatory scroll-pl-4 scroll-pr-4 pt-6 pb-12 pl-4 pr-24"
      >
        {items.map((item, index) => (
          <ProductCard key={`${item.id}-${index}`} item={item} />
        ))}
      </div>
      <CarouselDots count={items.length} dotsRef={dotsRef} />
    </div>
  );
}
