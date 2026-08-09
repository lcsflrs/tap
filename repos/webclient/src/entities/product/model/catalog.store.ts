import { create } from "zustand";
import { CATALOG_CATEGORIES, CATALOG_ITEMS } from "./catalog-items";
import type { CatalogCategory, CatalogCategoryId, CatalogItem } from "./types";

type CatalogState = {
  products: CatalogItem[];
  categories: CatalogCategory[];
  getById: (id: string) => CatalogItem | undefined;
  getByCategory: (categoryId: CatalogCategoryId) => CatalogItem[];
};

export const useCatalogStore = create<CatalogState>((_set, get) => ({
  products: CATALOG_ITEMS,
  categories: CATALOG_CATEGORIES,
  getById: (id) => get().products.find((product) => product.id === id),
  getByCategory: (categoryId) =>
    get().products.filter((product) => product.categoryId === categoryId),
}));
