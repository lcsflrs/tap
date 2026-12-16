import { create } from "zustand";
import type { CardData } from "@/shared/api/tap/types";

export type PaymentModalContent =
  | "choose-payment-method-store"
  | "confirm-payment-method"
  | "addCard"
  | "authenticate-card-wallet"
  | "insufficient-balance"
  | "add-balance";

type PaymentState = {
  open: boolean;
  modalContent: PaymentModalContent;
  defaultPaymentMethod: "card" | "balance" | null;
  defaultCardId: string | null;
  cards: CardData[];
  card: CardData | null;
  installments: 1 | 2 | 3;
  orderId: string | null;
  jwtToken: string | null;
  loadingQrCode: boolean;
  openModal: (content?: PaymentModalContent) => void;
  closeModal: () => void;
  setModalContent: (content: PaymentModalContent) => void;
  setDefaultPaymentMethod: (method: "card" | "balance" | null) => void;
  setDefaultCardId: (cardId: string | null) => void;
  setCards: (cards: CardData[]) => void;
  setCard: (card: CardData | null) => void;
  setInstallments: (n: 1 | 2 | 3) => void;
  setOrderId: (orderId: string | null) => void;
  setJwtToken: (jwtToken: string | null) => void;
  setLoadingQrCode: (loading: boolean) => void;
};

export const usePaymentStore = create<PaymentState>((set) => ({
  open: false,
  modalContent: "confirm-payment-method",
  defaultPaymentMethod: null,
  defaultCardId: null,
  cards: [],
  card: null,
  installments: 1,
  orderId: null,
  jwtToken: null,
  loadingQrCode: false,

  openModal: (content) =>
    set((state) => ({
      open: true,
      modalContent: content ?? state.modalContent,
    })),
  closeModal: () => set({ open: false }),
  setModalContent: (modalContent) => set({ modalContent }),
  setDefaultPaymentMethod: (defaultPaymentMethod) => set({ defaultPaymentMethod }),
  setDefaultCardId: (defaultCardId) => set({ defaultCardId }),
  setCards: (cards) => set({ cards }),
  setCard: (card) => set({ card }),
  setInstallments: (installments) => set({ installments }),
  setOrderId: (orderId) => set({ orderId: orderId == null ? null : String(orderId) }),
  setJwtToken: (jwtToken) => set({ jwtToken }),
  setLoadingQrCode: (loadingQrCode) => set({ loadingQrCode }),
}));
