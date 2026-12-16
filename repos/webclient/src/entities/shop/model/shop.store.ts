import { create } from "zustand";

type ShopState = {
  actualShopId: number | null;
  setActualShopId: (shopId: number | null) => void;
};

const STORAGE_KEY = "actual-shop-id";

function readStoredShopId(): number | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export const useShopStore = create<ShopState>((set) => ({
  actualShopId: readStoredShopId(),
  setActualShopId: (shopId) => {
    if (typeof window !== "undefined") {
      if (shopId == null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, String(shopId));
    }
    set({ actualShopId: shopId });
  },
}));
