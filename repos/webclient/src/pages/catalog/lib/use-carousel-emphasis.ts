import { useEffect, type RefObject } from "react";
import {
  horizontalPullForScale,
  opacityForDot,
  opacityForScale,
  scaleForDot,
  scaleForProgress,
} from "./carousel-scale";

export function useCarouselEmphasis(
  scrollerRef: RefObject<HTMLElement | null>,
  dotsRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    const scroller = scrollerRef.current;
    const dots = dotsRef.current;
    if (!scroller || !dots) return;

    let raf = 0;

    const update = () => {
      const cards = Array.from(
        scroller.querySelectorAll<HTMLElement>("[data-carousel-card]"),
      );
      if (cards.length === 0) return;

      const scrollerStyle = getComputedStyle(scroller);
      const paddingLeft =
        Number.parseFloat(scrollerStyle.paddingLeft) || 0;
      const baseGap =
        Number.parseFloat(scrollerStyle.columnGap || scrollerStyle.gap) || 0;
      const anchor = scroller.scrollLeft + paddingLeft;

      const cardWidth = cards[0].offsetWidth;
      const stride = cardWidth + baseGap;

      if (stride <= 0) return;

      const dotEls = Array.from(dots.children) as HTMLElement[];

      cards.forEach((card, index) => {
        const progress = (card.offsetLeft - anchor) / stride;
        const scale = scaleForProgress(progress);
        const pull = horizontalPullForScale(scale, cardWidth, baseGap);
        const translateX = -progress * pull;
        card.style.transform = `translateX(${translateX}px) scale(${scale})`;
        card.style.opacity = String(opacityForScale(scale));

        const dot = dotEls[index];
        if (!dot) return;
        dot.style.transform = `scale(${scaleForDot(scale)})`;
        dot.style.opacity = String(opacityForDot(scale));
      });
    };

    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };

    const onPointerDown = () => {
      scroller.classList.add("catalog-scroller--dragging");
    };

    const onPointerUp = () => {
      scroller.classList.remove("catalog-scroller--dragging");
    };

    update();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("pointerdown", onPointerDown);
    scroller.addEventListener("pointerup", onPointerUp);
    scroller.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("resize", onScroll);

    return () => {
      cancelAnimationFrame(raf);
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("pointerdown", onPointerDown);
      scroller.removeEventListener("pointerup", onPointerUp);
      scroller.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("resize", onScroll);
      scroller.classList.remove("catalog-scroller--dragging");
    };
  }, [scrollerRef, dotsRef]);
}
