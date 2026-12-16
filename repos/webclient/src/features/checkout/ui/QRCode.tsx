import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import QR from "qrcode";
import { cn } from "@/lib/utils";

export type QRCodeProps = HTMLAttributes<HTMLDivElement> & {
  data: string;
  foreground?: string;
  background?: string;
  robustness?: "L" | "M" | "Q" | "H";
  animationTrigger?: "touch" | "processing" | "success" | "idle";
};

export function QRCode({
  data,
  foreground = "#000000",
  background = "#ffffff",
  robustness = "M",
  className,
  animationTrigger = "idle",
  ...props
}: QRCodeProps) {
  const [svg, setSVG] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const newSvg = await QR.toString(data, {
          type: "svg",
          color: { dark: foreground, light: background },
          width: 200,
          errorCorrectionLevel: robustness,
          margin: 0,
        });
        if (!cancelled) setSVG(newSvg);
      } catch (error) {
        console.error(error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [data, foreground, background, robustness]);

  useEffect(() => {
    if (!containerRef.current || !svg || animationTrigger === "idle") return;

    const svgElement = containerRef.current.querySelector("svg");
    if (!svgElement) return;

    const paths = svgElement.querySelectorAll("path");
    const svgRect = svgElement.getBoundingClientRect();
    const centerX = svgRect.width / 2;
    const centerY = svgRect.height / 2;

    paths.forEach((path) => {
      path.style.animation = "none";
      path.style.transformOrigin = "center";
      const bbox = path.getBBox();
      const pathCenterX = bbox.x + bbox.width / 2;
      const pathCenterY = bbox.y + bbox.height / 2;
      const distance = Math.hypot(pathCenterX - centerX, pathCenterY - centerY);
      const maxDistance = Math.hypot(centerX, centerY);
      const delay = (distance / maxDistance) * 300;
      path.getBoundingClientRect();

      if (animationTrigger === "touch") {
        path.style.animation = `qr-ripple-touch 0.5s cubic-bezier(0.4, 0, 0.2, 1) ${delay}ms`;
      } else if (animationTrigger === "processing") {
        path.style.animation = `qr-ripple-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) ${delay}ms infinite`;
      } else if (animationTrigger === "success") {
        path.style.animation = `qr-ripple-success 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) ${delay}ms`;
      }
    });
  }, [svg, animationTrigger]);

  return (
    <div
      ref={containerRef}
      className={cn("[&>svg]:h-full [&>svg]:w-full", className)}
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
      {...props}
    />
  );
}
