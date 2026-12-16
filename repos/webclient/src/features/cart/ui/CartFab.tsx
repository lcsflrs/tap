import { AnimatePresence, motion } from "motion/react";
import { ShoppingCart } from "lucide-react";
import { useCartStore } from "../model/cart.store";

export function CartFab() {
  const openCart = useCartStore((s) => s.openCart);
  const isOpen = useCartStore((s) => s.isOpen);
  const totalQuantity = useCartStore((s) =>
    Object.values(s.items).reduce((sum, line) => sum + line.quantity, 0),
  );
  const showFab = totalQuantity > 0 && !isOpen;

  return (
    <AnimatePresence>
      {showFab ? (
        <motion.button
          type="button"
          aria-label={`Abrir carrinho, ${totalQuantity} ${totalQuantity === 1 ? "item" : "itens"}`}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 22, mass: 0.7 }}
          onClick={openCart}
          className="fixed right-5 bottom-24 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white shadow-[0_6px_16px_rgba(0,0,0,0.22)]"
        >
          <ShoppingCart className="h-6 w-6" strokeWidth={2} />
          <span
            aria-hidden
            className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold leading-none text-brand shadow-sm"
          >
            {totalQuantity}
          </span>
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}
