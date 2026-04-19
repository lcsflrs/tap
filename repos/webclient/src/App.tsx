import { ApolloAppProvider } from "@/app/providers/apollo-app-provider";
import { CadastrarPedidoPage } from "@/pages/cadastrar-pedido";

function App() {
  return (
    <ApolloAppProvider>
      <CadastrarPedidoPage />
    </ApolloAppProvider>
  );
}

export default App;
