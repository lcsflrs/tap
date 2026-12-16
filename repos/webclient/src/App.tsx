import { GoogleOAuthProvider } from "@react-oauth/google";
import { ApolloAppProvider } from "@/app/providers/apollo-app-provider";
import { AppLayout } from "@/app/layout/AppLayout";
import { useHashRoute } from "@/app/routing/use-hash-route";
import { CadastrarPedidoPage } from "@/pages/cadastrar-pedido";
import { CatalogPage } from "@/pages/catalog";
import { CheckoutPage } from "@/pages/checkout";
import { MonitorPage } from "@/pages/monitor";
import { AuthHost } from "@/features/auth/ui/AuthHost";
import { PaymentHost } from "@/features/payment/ui/PaymentHost";
import { env } from "@/shared/config/env";
import { AnimatedToastHost } from "@/shared/ui/AnimatedToast";

function CurrentPage() {
  const route = useHashRoute();
  switch (route.id) {
    case "monitor":
      return <MonitorPage />;
    case "catalog":
      return <CatalogPage id={route.catalogId} search={route.search} />;
    case "checkout":
      return <CheckoutPage />;
    case "cadastrar":
    default:
      return <CadastrarPedidoPage />;
  }
}

function App() {
  const route = useHashRoute();

  return (
    <GoogleOAuthProvider clientId={env.googleClientId || "missing-client-id"}>
      <ApolloAppProvider>
        <AppLayout current={route.id}>
          <CurrentPage />
        </AppLayout>
        <AuthHost />
        <PaymentHost />
        <AnimatedToastHost />
      </ApolloAppProvider>
    </GoogleOAuthProvider>
  );
}

export default App;
