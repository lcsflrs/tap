import { create } from "zustand";
import type { CartLine } from "./types";

type CartState = {
  items: Record<string, CartLine>;
  add: (productId: string) => void;
  subtract: (productId: string) => void;
  remove: (productId: string) => void;
  clear: () => void;
  quantityOf: (productId: string) => number;
};

export const useCartStore = create<CartState>((set, get) => ({
  items: {},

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
        const { [productId]: _, ...rest } = state.items;
        return { items: rest };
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
      const { [productId]: _, ...rest } = state.items;
      return { items: rest };
    }),

  clear: () => set({ items: {} }),

  quantityOf: (productId) => get().items[productId]?.quantity ?? 0,
}));
