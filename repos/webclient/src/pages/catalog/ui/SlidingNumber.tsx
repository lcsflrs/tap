import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/utils";

type SlidingNumberProps = {
  value: number;
  className?: string;
};

export function SlidingNumber({ value, className }: SlidingNumberProps) {
  const [[current, direction], setSlide] = useState<[number, number]>([value, 0]);

  if (value !== current) {
    setSlide([value, value > current ? 1 : -1]);
  }

  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center overflow-hidden tabular-nums leading-none",
        className,
      )}
    >
      <span className="invisible">{current}</span>
      <AnimatePresence initial={false} custom={direction}>
        <motion.span
          key={current}
          custom={direction}
          variants={{
            enter: (dir: number) => ({
              y: dir > 0 ? "-120%" : "120%",
              opacity: 0,
            }),
            center: { y: "0%", opacity: 1 },
            exit: (dir: number) => ({
              y: dir > 0 ? "120%" : "-120%",
              opacity: 0,
            }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="absolute inset-0 flex items-center justify-center"
        >
          {current}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
