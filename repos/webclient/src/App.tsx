import { ApolloAppProvider } from "@/app/providers/apollo-app-provider";
import { AppLayout } from "@/app/layout/AppLayout";
import { useHashRoute } from "@/app/routing/use-hash-route";
import { CadastrarPedidoPage } from "@/pages/cadastrar-pedido";
import { CatalogPage } from "@/pages/catalog";
import { MonitorPage } from "@/pages/monitor";
import { Toaster } from "sonner";

function CurrentPage() {
  const route = useHashRoute();
  switch (route.id) {
    case "monitor":
      return <MonitorPage />;
    case "catalog":
      return <CatalogPage id={route.catalogId} />;
    case "cadastrar":
    default:
      return <CadastrarPedidoPage />;
  }
}

function App() {
  const route = useHashRoute();
  return (
    <ApolloAppProvider>
      <AppLayout current={route.id}>
        <CurrentPage />
      </AppLayout>
      <Toaster richColors position="top-center" closeButton />
    </ApolloAppProvider>
  );
}

export default App;
