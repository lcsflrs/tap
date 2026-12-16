import { create } from "zustand";
import type { CartLine } from "./types";

type CartState = {
  items: Record<string, CartLine>;
  isOpen: boolean;
  add: (productId: string) => void;
  subtract: (productId: string) => void;
  remove: (productId: string) => void;
  clear: () => void;
  quantityOf: (productId: string) => number;
  openCart: () => void;
  closeCart: () => void;
};

function withoutItem(items: Record<string, CartLine>, productId: string) {
  const rest = { ...items };
  delete rest[productId];
  return rest;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: {},
  isOpen: false,

  add: (productId) =>
    set((state) => {
      const current = state.items[productId];
      const quantity = (current?.quantity ?? 0) + 1;
      return {
        items: {
          ...state.items,
          [productId]: { productId, quantity },
        },
      };
    }),

  subtract: (productId) =>
    set((state) => {
      const current = state.items[productId];
      if (!current) return state;

      if (current.quantity <= 1) {
        return { items: withoutItem(state.items, productId) };
      }

      return {
        items: {
          ...state.items,
          [productId]: { productId, quantity: current.quantity - 1 },
        },
      };
    }),

  remove: (productId) =>
    set((state) => {
      if (!(productId in state.items)) return state;
      return { items: withoutItem(state.items, productId) };
    }),

  clear: () => set({ items: {}, isOpen: false }),

  quantityOf: (productId) => get().items[productId]?.quantity ?? 0,

  openCart: () => set({ isOpen: true }),
  closeCart: () => set({ isOpen: false }),
}));
