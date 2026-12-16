# Frontend — Componentes

Organização por domínio. Componentes base e UI omitidos (ver [frontend-p0.md](../frontend-p0.md)).

## Base (`src/components/base/`)

| Componente | Uso |
|------------|-----|
| `BasePage`, `BaseHeader`, `BaseFooter` | Layout |
| `BaseBottomModal`, `BaseDialog` | Modais |
| `BaseButton`, `BaseTextButton` | Ações |
| `BaseCard`, `BaseInput` | UI |
| `BaseLoadingAnimation` | Loading |

## UI shadcn (`src/components/ui/`)

`button`, `input`, `label`, `form`, `drawer`, `spinner`, `credit-card`, `animated-toast`, `qr-code`, etc.

## Auth (P0)

| Componente | Arquivo |
|------------|---------|
| `RegisterModal` | `modal/Access/RegisterModal.tsx` |
| `PendentDataModal` | `modal/Access/pendent-data.modal.tsx` |
| `GoogleButton` | `button/GoogleButton.tsx` |

## Shopping / Fichas (P0)

| Componente | Arquivo |
|------------|---------|
| `ProductCard` | `Shopping/ProductCard.tsx` |
| `ProductsSection` | `Shopping/ProductsSection.tsx` |
| `PaymentTokenCard` | `Shopping/PaymentTokenCard.tsx` |
| `RapidTokensSection` | `Shopping/RapidTokensSection.tsx` |
| `PriceInfoFooter` | `Shopping/total-price.footer.tsx` |
| `GoToPartyHeader` | `headers/GoToPartyHeader.tsx` |

## Carrinho (P0)

| Componente | Arquivo |
|------------|---------|
| `CartPopup` | `Cart/CartPopup.tsx` |
| `CartItem` | `Cart/CartItem.tsx` |
| `ButtonCart` | `Cart/ButtonCart.tsx` |
| `ButtonCleanCart` | `Cart/ButtonCleanCart.tsx` |
| `ProductCard` (cart) | `Cart/ProductCard.tsx` |

## Checkout (P0)

| Componente | Arquivo |
|------------|---------|
| `PaymentInfoCard` | `Checkout/PaymentInfoCard.tsx` |
| `payment-info-balance` | `Checkout/payment-info-balance.tsx` |
| `ProductCard` (checkout) | `Checkout/ProductCard.tsx` |
| `BackHeader` | `headers/BackHeader.tsx` |

## Pagamento — Modais (P0–P2)

| Componente | Arquivo | Prioridade |
|------------|---------|------------|
| `DefinePaymentModal` | `modal/MethodPayment/DefinePaymentModal.tsx` | P0 |
| `AddCardWalletModal` | `modal/Balance/add-card-wallet-new.modal.tsx` | P0 |
| `AuthenticateCardModal` | `modal/MethodPayment/AuthenticateCardModal.tsx` | P0 |
| `InstallmentCard` | `modal/MethodPayment/components/InstallmentCard.tsx` | P0 |
| `PaymentMethodCard` | `modal/MethodPayment/components/PaymentMethodCard.tsx` | P0 |
| `ChoosePaymentMethodModal` | `modal/MethodPayment/ChoosePaymentMethodModal.tsx` | P1 |
| `BuyInviteModal` | `modal/MethodPayment/BuyInviteModal.tsx` | P1 |
| `qrcode-buy-ingress.modal` | `modal/MethodPayment/qrcode-buy-ingress.modal.tsx` | P1 |
| `confirm-payment-method.modal` | `modal/MethodPayment/confirm-payment-method.modal.tsx` | P2 |
| `choose-payment-method-store.modal` | `modal/MethodPayment/choose-payment-method-store.modal.tsx` | P2 |
| `insufficient-balance.modal` | `modal/MethodPayment/insufficient-balance.modal.tsx` | P2 |

## Wallet / Balance (P1)

| Componente | Arquivo |
|------------|---------|
| `add-balance.modal` | `modal/Balance/add-balance.modal.tsx` |
| `qrcode-balance.modal` | `modal/Balance/qrcode-balance.modal.tsx` |
| `authenticate-card-wallet.modal` | `modal/Balance/authenticate-card-wallet.modal.tsx` |
| `payment-method-wallet` | `store/wallet/components/payment-method-wallet.tsx` |
| `customer-sales-history` | `store/wallet/components/customer-sales-history.tsx` |

## Convites (P1)

| Componente | Arquivo |
|------------|---------|
| `InviteModal` | `modal/Invite/InviteModal.tsx` |
| `InvitedUserStatus` | `Invite/Management/InvitedUserStatus.tsx` |

## Information (P0–P1)

| Componente | Arquivo |
|------------|---------|
| `InformationQRCode` | `modal/Information/InformationQRCode.tsx` |
| `InformationInstallments` | `modal/Information/InformationInstallments.tsx` |

## Management (P3)

| Componente | Arquivo |
|------------|---------|
| `CashierProductCard` | `(management)/CashierProductCard.tsx` |
| `CashierChooseMethodModal` | `(management)/CashierChooseMethodModal.tsx` |
| `CashierBraceletNumberModal` | `(management)/CashierBraceletNumberModal.tsx` |
| `WorkerCard` | `(management)/WorkerCard.tsx` |
| `AddWorkerModal` | `(management)/AddWorkerModal.tsx` |
| `AuthorizeEntriesModal` | `(management)/AuthorizeEntriesModal.tsx` |
| `ManageBatchesModal` | `(management)/ManageBatchesModal.tsx` |
| `ManageProductsModal` | `(management)/ManageProductsModal.tsx` |
| `IngressViaPixModal` | `(management)/IngressViaPixModal.tsx` |
| `IngressPendentDataModal` | `(management)/IngressPendentDataModal.tsx` |
| `LastSalesCard` | `(management)/LastSalesCard.tsx` |
| `ShowDataCard` | `(management)/ShowDataCard.tsx` |
| `ProductDataCard` | `(management)/ProductDataCard.tsx` |

## Landing (P3)

| Componente | Arquivo |
|------------|---------|
| `Header` | `(landing-page)/header.tsx` |
| `Hero` | `(landing-page)/hero.section.tsx` |
| `Research` | `(landing-page)/research.section.tsx` |
| `Contact` | `(landing-page)/contact.section.tsx` |
| `Footer` | `(landing-page)/footer.tsx` |

## Utilitários de componente

| Util | Arquivo |
|------|---------|
| `getProductImage` | `utils/getProductImage.ts` |
| `getTapLogo` | `utils/getTapLogo.ts` |
| `getCardBrandIcon` | `utils/getCardBrandIcon.ts` |
| `getMoneyFormatted` | `utils/currency/getMoneyFormatted.ts` |
| `getPhraseByStatus` | `utils/functions/getPhraseByStatus.ts` |
