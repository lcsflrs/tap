import { create } from "zustand";
import type { ReactNode } from "react";

export type ToastType = "success" | "error" | "warning" | "info" | "loading";

export type ToastConfig = {
  type: ToastType;
  message: string;
  icon?: ReactNode;
  bgColor?: string;
  textColor?: string;
};

type ShowToastOptions = {
  id?: string;
  autoClose?: boolean;
  autoCloseDuration?: number;
};

type ToastState = {
  isVisible: boolean;
  config: ToastConfig | null;
  autoClose: boolean;
  autoCloseDuration: number;
  activeId: string | null;
  showToast: (config: ToastConfig, options?: ShowToastOptions) => void;
  hideToast: () => void;
  updateMessage: (message: string) => void;
  updateConfig: (partial: Partial<ToastConfig>) => void;
  setAutoClose: (autoClose: boolean, autoCloseDuration?: number) => void;
};

export const useToastStore = create<ToastState>((set, get) => ({
  isVisible: false,
  config: null,
  autoClose: true,
  autoCloseDuration: 3000,
  activeId: null,

  showToast: (config, options) =>
    set({
      config,
      isVisible: true,
      activeId: options?.id ?? null,
      autoClose: options?.autoClose ?? config.type !== "loading",
      autoCloseDuration: options?.autoCloseDuration ?? 3000,
    }),

  hideToast: () => set({ isVisible: false }),

  updateMessage: (message) => {
    const prev = get().config;
    if (prev) set({ config: { ...prev, message } });
  },

  updateConfig: (partial) => {
    const prev = get().config;
    if (prev) set({ config: { ...prev, ...partial } });
  },

  setAutoClose: (autoClose, autoCloseDuration) =>
    set({
      autoClose,
      ...(autoCloseDuration !== undefined ? { autoCloseDuration } : {}),
    }),
}));
