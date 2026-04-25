import { ApolloAppProvider } from "@/app/providers/apollo-app-provider";
import { CadastrarPedidoPage } from "@/pages/cadastrar-pedido";
import { Toaster } from "sonner";

function App() {
  return (
    <ApolloAppProvider>
      <CadastrarPedidoPage />
      <Toaster richColors position="top-center" closeButton />
    </ApolloAppProvider>
  );
}

export default App;
