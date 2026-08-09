import { create } from "zustand";
import { CATALOG_ITEMS } from "./catalog-items";
import type { CatalogItem } from "./types";

type CatalogState = {
  products: CatalogItem[];
  getById: (id: string) => CatalogItem | undefined;
};

export const useCatalogStore = create<CatalogState>((_set, get) => ({
  products: CATALOG_ITEMS,
  getById: (id) => get().products.find((product) => product.id === id),
}));
