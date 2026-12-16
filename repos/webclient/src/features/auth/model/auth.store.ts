import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  SignInGoogleContent,
  TapAuthStatus,
  TapUser,
} from "@/shared/api/tap/types";
import { setApolloAuthToken } from "@/shared/api/apollo/client";

export type AuthSession = {
  token: string;
  status: TapAuthStatus;
  user: TapUser;
  hasCreditCard: boolean;
  document?: string;
};

export type AuthModalContent =
  | "signin"
  | "email-request"
  | "email-verify"
  | "pendent-data"
  | "ready"
  | null;

type PendingEmail = {
  email: string;
  fullName: string;
};

type AuthState = {
  session: AuthSession | null;
  open: boolean;
  modalContent: AuthModalContent;
  pendingEmail: PendingEmail | null;
  setSessionFromSignIn: (content: SignInGoogleContent) => void;
  updateStatus: (status: TapAuthStatus) => void;
  completePendentData: (document: string) => void;
  clearSession: () => void;
  openSignIn: () => void;
  openEmailRequest: () => void;
  openEmailVerify: () => void;
  openPendentData: () => void;
  setPendingEmail: (pending: PendingEmail | null) => void;
  closeModal: () => void;
  setOpen: (open: boolean) => void;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      session: null,
      open: false,
      modalContent: null,
      pendingEmail: null,

      setSessionFromSignIn: (content) => {
        const session: AuthSession = {
          token: content.token,
          status: content.status,
          user: content.user,
          hasCreditCard: content.hasCreditCard,
        };
        setApolloAuthToken(session.token);
        set({
          session,
          pendingEmail: null,
          modalContent: content.status === "pendent" ? "pendent-data" : "ready",
          open: content.status === "pendent",
        });
      },

      updateStatus: (status) => {
        const current = get().session;
        if (!current) return;
        set({
          session: { ...current, status },
          modalContent: status === "ready" ? "ready" : "pendent-data",
        });
      },

      completePendentData: (document) => {
        const current = get().session;
        if (!current) return;
        set({
          session: { ...current, status: "ready", document },
          modalContent: "ready",
        });
      },

      clearSession: () => {
        setApolloAuthToken(null);
        set({
          session: null,
          open: false,
          modalContent: null,
          pendingEmail: null,
        });
      },

      openSignIn: () => set({ open: true, modalContent: "signin" }),
      openEmailRequest: () => set({ open: true, modalContent: "email-request" }),
      openEmailVerify: () => set({ open: true, modalContent: "email-verify" }),
      openPendentData: () => set({ open: true, modalContent: "pendent-data" }),
      setPendingEmail: (pendingEmail) => set({ pendingEmail }),
      closeModal: () => set({ open: false }),
      setOpen: (open) => set({ open }),
    }),
    {
      name: "tap-auth-session",
      partialize: (state) => ({ session: state.session }),
      onRehydrateStorage: () => (state) => {
        setApolloAuthToken(state?.session?.token ?? null);
      },
    },
  ),
);
