import { AnimatePresence, motion } from "motion/react";
import { CartSheet, useCartStore } from "@/features/cart";
import { CatalogFooter } from "./CatalogFooter";

/** Fixed bottom stack: cart sheet sits flush on top of the Gerar Ficha footer. */
export function CatalogBottomChrome() {
  const isOpen = useCartStore((s) => s.isOpen);
  const closeCart = useCartStore((s) => s.closeCart);

  return (
    <>
      <AnimatePresence>
        {isOpen ? (
          <motion.button
            type="button"
            aria-label="Fechar carrinho"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[60] bg-black/60"
            onClick={closeCart}
          />
        ) : null}
      </AnimatePresence>

      <div className="fixed bottom-0 left-1/2 z-[70] flex w-full max-w-[1126px] -translate-x-1/2 flex-col shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
        <CartSheet />
        <CatalogFooter />
      </div>
    </>
  );
}
