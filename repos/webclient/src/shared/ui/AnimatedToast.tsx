import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, XCircle } from "lucide-react";
import { Spinner } from "@/shared/ui/Spinner";
import { TextAnimate } from "@/shared/ui/TextAnimate";
import {
  useToastStore,
  type ToastConfig,
  type ToastType,
} from "@/shared/model/toast.store";

const defaultStyles: Record<
  ToastType,
  { bg: string; text: string; icon: ReactNode }
> = {
  success: {
    bg: "bg-green-500",
    text: "text-white",
    icon: <CheckCircle2 className="size-5 shrink-0" />,
  },
  error: {
    bg: "bg-red-500",
    text: "text-white",
    icon: <XCircle className="size-5 shrink-0" />,
  },
  warning: {
    bg: "bg-yellow-500",
    text: "text-white",
    icon: <AlertCircle className="size-5 shrink-0" />,
  },
  info: {
    bg: "bg-blue-400",
    text: "text-white",
    icon: <Info className="size-5 shrink-0" />,
  },
  loading: {
    bg: "bg-blue-400",
    text: "text-white",
    icon: <Spinner className="shrink-0" />,
  },
};

type AnimatedToastProps = {
  config: ToastConfig;
  isVisible: boolean;
  onClose?: () => void;
  autoClose?: boolean;
  autoCloseDuration?: number;
};

export function AnimatedToast({
  config,
  isVisible,
  onClose,
  autoClose = false,
  autoCloseDuration = 3000,
}: AnimatedToastProps) {
  const messageTextRef = useRef<HTMLSpanElement | null>(null);
  const [messageWidth, setMessageWidth] = useState<number | undefined>(
    undefined,
  );
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => setHasEntered(Boolean(isVisible)),
      isVisible ? 10 : 0,
    );
    return () => clearTimeout(timer);
  }, [isVisible, config]);

  useEffect(() => {
    const el = messageTextRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      setMessageWidth(el.offsetWidth);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [config]);

  useEffect(() => {
    if (isVisible && autoClose && config.type !== "loading") {
      const timeout = setTimeout(() => {
        onClose?.();
      }, autoCloseDuration);
      return () => clearTimeout(timeout);
    }
  }, [isVisible, autoClose, autoCloseDuration, onClose, config]);

  const style = defaultStyles[config.type];
  const bgColor = config.bgColor || style.bg;
  const textColor = config.textColor || style.text;
  const icon = config.icon ?? style.icon;

  return (
    <div
      className={`fixed top-4 left-1/2 z-[9999] rounded-full py-2 pr-6 pl-4 whitespace-nowrap shadow-lg ${bgColor} ${textColor}`}
      style={{
        transform: hasEntered
          ? "translateX(-50%) translateY(0)"
          : "translateX(-50%) translateY(-150%)",
        opacity: hasEntered ? 1 : 0,
        width: messageWidth ? `${messageWidth + 64}px` : "auto",
        transition: `
          transform 500ms cubic-bezier(0.34, 1.56, 0.64, 1),
          opacity 500ms ease-out,
          width 700ms cubic-bezier(0.68, -0.55, 0.265, 1.55)
        `,
        pointerEvents: isVisible ? "auto" : "none",
      }}
    >
      <div className="flex items-center gap-2">
        {icon}
        <span
          ref={messageTextRef}
          className="inline-flex"
          style={{
            animation: "bounce-in 600ms cubic-bezier(0.68, -0.55, 0.265, 1.55)",
            transformOrigin: "center center",
            willChange: "transform, opacity",
          }}
        >
          <TextAnimate
            key={`${config.type}-${config.message}`}
            className="inline-flex pr-2"
            delay={0.13}
          >
            {config.message}
          </TextAnimate>
        </span>
      </div>
    </div>
  );
}

export function AnimatedToastHost() {
  const config = useToastStore((s) => s.config);
  const isVisible = useToastStore((s) => s.isVisible);
  const hideToast = useToastStore((s) => s.hideToast);
  const autoClose = useToastStore((s) => s.autoClose);
  const autoCloseDuration = useToastStore((s) => s.autoCloseDuration);

  if (!config) return null;

  return (
    <AnimatedToast
      config={config}
      isVisible={isVisible}
      onClose={hideToast}
      autoClose={autoClose}
      autoCloseDuration={autoCloseDuration}
    />
  );
}
