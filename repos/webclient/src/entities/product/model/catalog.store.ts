import { create } from "zustand";
import { CATALOG_CATEGORIES, CATALOG_ITEMS } from "./catalog-items";
import type { CatalogCategory, CatalogCategoryId, CatalogItem } from "./types";
import { formatCentsToBrl } from "@/features/cart/lib/money";
import type { ShopCatalogProduct } from "@/shared/api/tap/types";
import { tapApi } from "@/shared/api/tap/tap-api";

type CatalogState = {
  products: CatalogItem[];
  categories: CatalogCategory[];
  loading: boolean;
  error: string | null;
  getById: (id: string) => CatalogItem | undefined;
  getByCategory: (categoryId: CatalogCategoryId) => CatalogItem[];
  loadShopCatalog: (shopId: string) => Promise<void>;
  resetToMock: () => void;
};

function mapApiProducts(catalog: ShopCatalogProduct[]): {
  products: CatalogItem[];
  categories: CatalogCategory[];
} {
  const products: CatalogItem[] = catalog.map((product) => {
    const price = product.priceInCents / 100;
    return {
      id: String(product.id),
      categoryId: product.productType || "outros",
      name: product.name,
      dose: product.dosage ?? "",
      recipiente: product.containerType ?? "",
      valor: formatCentsToBrl(product.priceInCents),
      price,
      productId: product.productId ?? product.id,
    };
  });

  const categoryIds = [...new Set(products.map((p) => p.categoryId))];
  const categories = categoryIds.map((id) => ({
    id,
    title: id.charAt(0).toUpperCase() + id.slice(1),
  }));

  return { products, categories };
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  products: CATALOG_ITEMS,
  categories: CATALOG_CATEGORIES,
  loading: false,
  error: null,

  getById: (id) => get().products.find((product) => product.id === id),
  getByCategory: (categoryId) =>
    get().products.filter((product) => product.categoryId === categoryId),

  resetToMock: () =>
    set({
      products: CATALOG_ITEMS,
      categories: CATALOG_CATEGORIES,
      loading: false,
      error: null,
    }),

  loadShopCatalog: async (shopId) => {
    set({ loading: true, error: null });
    try {
      const data = await tapApi.getShopCatalog(shopId);
      const mapped = mapApiProducts(data.catalog ?? []);
      set({
        products: mapped.products,
        categories: mapped.categories,
        loading: false,
        error: null,
      });
    } catch (error) {
      console.error(error);
      set({
        loading: false,
        error: "Não foi possível carregar o catálogo da loja.",
      });
    }
  },
}));
