import type { RefObject } from "react";

type CarouselDotsProps = {
  count: number;
  dotsRef: RefObject<HTMLDivElement | null>;
};

export function CarouselDots({ count, dotsRef }: CarouselDotsProps) {
  return (
    <div
      ref={dotsRef}
      className="catalog-dots flex items-center justify-center gap-2"
      aria-hidden
    >
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="catalog-dot" />
      ))}
    </div>
  );
}
