import { useEffect, useState } from "react";
import { ChevronLeft, WifiOff } from "lucide-react";
import { io, type Socket } from "socket.io-client";
import { toast } from "@/shared/lib/toast";
import { env } from "@/shared/config/env";
import { useAuthStore } from "@/features/auth/model/auth.store";
import { usePaymentStore } from "@/features/payment/model/payment.store";
import { useCartStore } from "@/features/cart/model/cart.store";
import { useCatalogStore } from "@/entities/product/model/catalog.store";
import { useShopStore } from "@/entities/shop/model/shop.store";
import { ROUTES, navigateHash } from "@/app/routing/use-hash-route";
import { QRCode } from "@/features/checkout/ui/QRCode";
import { PaymentInfoCard } from "@/features/checkout/ui/PaymentInfoCard";
import { PaymentInfoBalance } from "@/features/checkout/ui/PaymentInfoBalance";
import { CheckoutProductCard } from "@/features/checkout/ui/CheckoutProductCard";

type PaymentStatus =
  | "awaiting_payment"
  | "processing"
  | "error_payment"
  | "paid";

function updatePurchaseHistory(
  lines: Array<{ productId: string; quantity: number }>,
  getById: (id: string) => { categoryId: string } | undefined,
) {
  const purchaseHistory = JSON.parse(
    localStorage.getItem("purchaseHistory") || "{}",
  ) as Record<
    string,
    { total: number; products: Record<string, number> }
  >;

  for (const line of lines) {
    const product = getById(line.productId);
    if (!product) continue;
    const type = product.categoryId;
    if (!purchaseHistory[type]) {
      purchaseHistory[type] = { total: 0, products: {} };
    }
    purchaseHistory[type].total += line.quantity;
    purchaseHistory[type].products[line.productId] =
      (purchaseHistory[type].products[line.productId] || 0) + line.quantity;
  }

  localStorage.setItem("purchaseHistory", JSON.stringify(purchaseHistory));
}

export function CheckoutPage() {
  const token = useAuthStore((s) => s.session?.token);
  const orderId = usePaymentStore((s) => s.orderId);
  const defaultPaymentMethod = usePaymentStore((s) => s.defaultPaymentMethod);
  const actualShopId = useShopStore((s) => s.actualShopId);
  const items = useCartStore((s) => s.items);
  const getById = useCatalogStore((s) => s.getById);

  const [isConnected, setIsConnected] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>();
  const [qrAnimation, setQrAnimation] = useState<
    "idle" | "touch" | "processing" | "success"
  >("idle");

  const lines = Object.values(items);

  useEffect(() => {
    if (!actualShopId || !orderId) {
      const shopId =
        actualShopId ?? Number(localStorage.getItem("actual-shop-id"));
      if (shopId) {
        navigateHash(`${ROUTES.catalog(String(shopId))}?clear=true`);
      } else {
        navigateHash(ROUTES.cadastrar);
      }
    }
  }, [actualShopId, orderId]);

  useEffect(() => {
    if (!token || !orderId) return;

    const socket: Socket = io(env.tapApiUrl, {
      auth: { token },
    });

    socket.on("connect", () => {
      setIsConnected(true);
      socket.emit("check_payment_token", orderId);
    });
    socket.on("disconnect", () => setIsConnected(false));

    socket.on("update_order", (status: PaymentStatus) => {
      const toastId = "toast-processing-payment";
      setPaymentStatus(status);

      if (status === "processing") {
        setQrAnimation("processing");
        toast.loading("Processando pagamento...", {
          id: toastId,
          duration: Infinity,
        });
      }

      if (status === "paid") {
        setQrAnimation("success");
        toast.success("Pagamento autorizado!", { id: toastId });
        const currentLines = Object.values(useCartStore.getState().items);
        updatePurchaseHistory(currentLines, useCatalogStore.getState().getById);
      }
    });

    return () => {
      socket.close();
    };
  }, [token, orderId]);

  function handleBack() {
    const shopId =
      actualShopId ?? Number(localStorage.getItem("actual-shop-id"));
    if (shopId) navigateHash(`${ROUTES.catalog(String(shopId))}?clear=true`);
  }

  function handleEditProducts() {
    const shopId =
      actualShopId ?? Number(localStorage.getItem("actual-shop-id"));
    if (shopId) navigateHash(ROUTES.catalog(String(shopId)));
  }

  function handleTouchQRCode() {
    if (paymentStatus === "processing" || paymentStatus === "error_payment") {
      return;
    }
    if (paymentStatus === "paid") {
      setQrAnimation("success");
      toast.success("Pagamento já foi realizado!");
      return;
    }
    setQrAnimation("touch");
    setTimeout(() => setQrAnimation("idle"), 600);
  }

  return (
    <div className="relative min-h-svh bg-gray-200 pb-8">
      <header className="flex items-center px-2 py-2">
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-1 p-2 text-gray-800"
          aria-label="Voltar"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      </header>

      {isConnected ? (
        <span className="absolute top-0 right-0 mt-5 mr-6">
          <span className="relative flex h-4 w-4">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
            <span className="relative inline-flex h-4 w-4 rounded-full bg-[#00A3E9]" />
          </span>
        </span>
      ) : (
        <span className="absolute top-0 right-0 mt-4 mr-6 text-gray-700">
          <WifiOff className="h-6 w-6" />
        </span>
      )}

      <div className="mt-1 flex flex-col items-center px-6">
        <div
          className="mt-2 rounded-sm bg-white p-4"
          onClick={handleTouchQRCode}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") handleTouchQRCode();
          }}
          role="button"
          tabIndex={0}
        >
          {orderId ? (
            <QRCode
              data={String(orderId)}
              className="h-[160px] w-[160px]"
              animationTrigger={qrAnimation}
            />
          ) : null}
        </div>

        {defaultPaymentMethod === "card" ? (
          <PaymentInfoCard />
        ) : (
          <PaymentInfoBalance />
        )}

        <div className="mt-4 h-0.5 w-full bg-gray-300" />
      </div>

      <div className="mt-4 flex w-full flex-col gap-4 px-6 pb-8">
        <div className="flex w-full justify-between">
          <h3 className="!m-0 text-lg !font-bold !text-gray-800">
            Seus produtos
          </h3>
          <button
            type="button"
            onClick={handleEditProducts}
            className="px-3 font-semibold text-gray-900 uppercase"
          >
            Editar
          </button>
        </div>
        {lines.map((line) => {
          const product = getById(line.productId);
          if (!product) return null;
          return (
            <CheckoutProductCard
              key={line.productId}
              product={product}
              quantity={line.quantity}
            />
          );
        })}
      </div>
    </div>
  );
}
