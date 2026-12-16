import { useToastStore, type ToastType } from "@/shared/model/toast.store";

export type ToastOptions = {
  id?: string | number;
  duration?: number;
};

let seq = 0;

function nextId() {
  seq += 1;
  return `toast-${seq}`;
}

function resolveAutoClose(type: ToastType, duration?: number) {
  if (duration === Infinity) {
    return { autoClose: false, autoCloseDuration: 3000 };
  }
  if (typeof duration === "number") {
    return { autoClose: true, autoCloseDuration: duration };
  }
  if (type === "loading") {
    return { autoClose: false, autoCloseDuration: 3000 };
  }
  return { autoClose: true, autoCloseDuration: type === "error" ? 4000 : 3000 };
}

function show(type: ToastType, message: string, options?: ToastOptions) {
  const id = String(options?.id ?? nextId());
  const { autoClose, autoCloseDuration } = resolveAutoClose(type, options?.duration);
  const store = useToastStore.getState();

  if (store.isVisible && store.activeId === id && store.config) {
    store.updateConfig({ type, message });
    store.setAutoClose(autoClose, autoCloseDuration);
  } else {
    store.showToast({ type, message }, { id, autoClose, autoCloseDuration });
  }

  return id;
}

export const toast = {
  success: (message: string, options?: ToastOptions) =>
    show("success", message, options),
  error: (message: string, options?: ToastOptions) =>
    show("error", message, options),
  warning: (message: string, options?: ToastOptions) =>
    show("warning", message, options),
  info: (message: string, options?: ToastOptions) =>
    show("info", message, options),
  loading: (message: string, options?: ToastOptions) =>
    show("loading", message, options),
  dismiss: () => useToastStore.getState().hideToast(),
  promiseWithSteps: async <T>(
    promiseOrFn: Promise<T> | (() => Promise<T>),
    messages: {
      loading: string[];
      success: string | ((data: T) => string);
      error: string | ((error: unknown) => string);
      stepInterval?: number;
    },
  ): Promise<T> => {
    const store = useToastStore.getState();
    store.showToast(
      { type: "loading", message: messages.loading[0] },
      { autoClose: false },
    );

    let currentIndex = 0;
    const interval = setInterval(() => {
      currentIndex = (currentIndex + 1) % messages.loading.length;
      useToastStore.getState().updateMessage(messages.loading[currentIndex]);
    }, messages.stepInterval || 2000);

    try {
      const resolvedPromise =
        typeof promiseOrFn === "function" ? promiseOrFn() : promiseOrFn;
      const data = await resolvedPromise;
      clearInterval(interval);

      const successMessage =
        typeof messages.success === "function"
          ? messages.success(data)
          : messages.success;

      useToastStore.getState().updateConfig({
        type: "success",
        message: successMessage,
      });
      useToastStore.getState().setAutoClose(true, 3000);
      return data;
    } catch (error) {
      clearInterval(interval);

      const errorMessage =
        typeof messages.error === "function"
          ? messages.error(error)
          : messages.error;

      useToastStore.getState().updateConfig({
        type: "error",
        message: errorMessage,
      });
      useToastStore.getState().setAutoClose(true, 4000);
      throw error;
    }
  },
};
