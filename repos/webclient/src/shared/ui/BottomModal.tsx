import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

type BottomModalProps = {
  open: boolean;
  onClose?: () => void;
  header?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
};

export function BottomModal({
  open,
  onClose,
  header,
  footer,
  children,
  className,
}: BottomModalProps) {
  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[90] flex items-end justify-center">
          <motion.div
            role="presentation"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/60"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 36, mass: 0.9 }}
            className={cn(
              "relative z-10 flex max-h-[min(88svh,40rem)] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-xl",
              className,
            )}
          >
            {header ? <div className="w-full shrink-0 p-0">{header}</div> : null}
            <div className="min-h-0 w-full flex-1 overflow-y-auto px-5 pb-4">{children}</div>
            {footer ? (
              <>
                <div className="mx-4 w-auto border-t border-gray-200" />
                <div className="w-full shrink-0 p-4">{footer}</div>
              </>
            ) : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
