import { useEffect } from "react";
import { toast } from "@/shared/lib/toast";
import { CartFab } from "@/features/cart";
import { useCartStore } from "@/features/cart/model/cart.store";
import { useCatalogStore } from "@/entities/product/model/catalog.store";
import { useShopStore } from "@/entities/shop/model/shop.store";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { usePaymentStore } from "@/features/payment/model/payment.store";
import { useApolloClient } from "@apollo/client/react";
import { useBalancePayment } from "@/features/payment/model/use-balance-payment";
import { useCartTotals } from "@/features/payment/model/use-cart-totals";
import { fetchWalletInfo } from "@/features/payment/api/wallet.client";
import { ROUTES, navigateHash } from "@/app/routing/use-hash-route";
import { CatalogBottomChrome } from "./CatalogBottomChrome";
import { ProductCarousel } from "./ProductCarousel";

type CatalogPageProps = {
  id: string;
  search: URLSearchParams;
};

export function CatalogPage({ id, search }: CatalogPageProps) {
  const categories = useCatalogStore((s) => s.categories);
  const products = useCatalogStore((s) => s.products);
  const loading = useCatalogStore((s) => s.loading);
  const loadShopCatalog = useCatalogStore((s) => s.loadShopCatalog);
  const getById = useCatalogStore((s) => s.getById);

  const setActualShopId = useShopStore((s) => s.setActualShopId);
  const setInstallments = usePaymentStore((s) => s.setInstallments);
  const setModalContent = usePaymentStore((s) => s.setModalContent);
  const openPayment = usePaymentStore((s) => s.openModal);
  const openSignIn = useAuthStore((s) => s.openSignIn);
  const session = useAuthStore((s) => s.session);
  const clearCart = useCartStore((s) => s.clear);
  const add = useCartStore((s) => s.add);
  const items = useCartStore((s) => s.items);
  const { isEmpty } = useCartTotals();
  const { handleBalancePayment } = useBalancePayment();
  const client = useApolloClient();

  const shouldClearCart = search.get("clear") === "true";
  const redirectFromSignin = search.get("redirect-from-signin") === "true";
  const spctRaw = search.get("spct");

  useEffect(() => {
    setInstallments(1);
    setActualShopId(Number(id));
    setModalContent("confirm-payment-method");
    void loadShopCatalog(id);
  }, [id, setInstallments, setActualShopId, setModalContent, loadShopCatalog]);

  useEffect(() => {
    if (!shouldClearCart) return;
    clearCart();
    navigateHash(ROUTES.catalog(id));
  }, [shouldClearCart, clearCart, id]);

  useEffect(() => {
    if (!redirectFromSignin) return;
    navigateHash(ROUTES.catalog(id));

    if (!session?.status) return;

    if (session.status === "ready" && !isEmpty) {
      openPayment();
      return;
    }
    openSignIn();
  }, [
    redirectFromSignin,
    session?.status,
    isEmpty,
    openPayment,
    openSignIn,
    id,
  ]);

  useEffect(() => {
    if (!spctRaw || products.length === 0) return;
    if (Object.keys(items).length > 0) return;

    try {
      const parsed = JSON.parse(spctRaw) as Array<{ pId: number; qtt: number }>;
      for (const item of parsed) {
        const product = getById(String(item.pId));
        if (!product) continue;
        for (let i = 0; i < item.qtt; i += 1) add(String(item.pId));
      }
    } catch (error) {
      console.error(error);
    }
  }, [spctRaw, products, items, getById, add]);

  async function handleGenerateFicha() {
    if (isEmpty) {
      toast.info("Você precisa adicionar algum produto para gerar a ficha", {
        id: "toast-info-empty-bar-ticket",
      });
      return;
    }

    if (session?.status !== "ready") {
      openSignIn();
      return;
    }

    try {
      const wallet = await fetchWalletInfo(client);
      const method = wallet.defaultPaymentMethod;

      if (!method) {
        setModalContent("choose-payment-method-store");
        openPayment("choose-payment-method-store");
      } else if (method === "card") {
        setModalContent("confirm-payment-method");
        openPayment("confirm-payment-method");
      } else if (method === "balance") {
        await handleBalancePayment();
      }
    } catch (error) {
      console.error(error);
      toast.error("Não foi possível carregar dados de pagamento.");
    }
  }

  if (loading && products.length === 0) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center bg-gray-200">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-gray-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 bg-gray-200 py-4 pb-24">
      {categories.map((category, index) => {
        const categoryItems = products.filter(
          (product) => product.categoryId === category.id,
        );
        const carouselItems = [...categoryItems, ...categoryItems];

        return (
          <ProductCarousel
            key={category.id}
            title={category.title}
            items={carouselItems}
            index={index}
          />
        );
      })}
      <CartFab />
      <CatalogBottomChrome onGenerate={handleGenerateFicha} />
    </div>
  );
}
