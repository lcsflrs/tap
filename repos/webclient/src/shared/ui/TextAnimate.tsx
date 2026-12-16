import { memo } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

type TextAnimateProps = {
  children: string;
  className?: string;
  delay?: number;
  duration?: number;
};

function TextAnimateBase({
  children,
  className,
  delay = 0,
  duration = 0.3,
}: TextAnimateProps) {
  const segments = children.split("");
  const stagger = duration / Math.max(segments.length, 1);

  return (
    <motion.span
      className={cn("inline-flex whitespace-pre-wrap", className)}
      initial="hidden"
      animate="show"
      aria-label={children}
      variants={{
        hidden: { opacity: 1 },
        show: {
          opacity: 1,
          transition: {
            delayChildren: delay,
            staggerChildren: stagger,
          },
        },
      }}
    >
      <span className="sr-only">{children}</span>
      {segments.map((segment, i) => (
        <motion.span
          key={`${segment}-${i}`}
          className="inline-block whitespace-pre"
          aria-hidden
          variants={{
            hidden: { x: 20, opacity: 0 },
            show: {
              x: 0,
              opacity: 1,
              transition: { duration: 0.3 },
            },
          }}
        >
          {segment}
        </motion.span>
      ))}
    </motion.span>
  );
}

export const TextAnimate = memo(TextAnimateBase);
