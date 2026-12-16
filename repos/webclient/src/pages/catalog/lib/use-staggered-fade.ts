import { useEffect, useState } from "react";

/** Entrance fade: delay `100 + index * stepMs`, or immediate when `index > 8`. */
export function useStaggeredFade(index: number, stepMs: number) {
  const [fade, setFade] = useState(() => index > 8);

  useEffect(() => {
    if (index > 8) {
      setFade(true);
      return;
    }

    const timeoutId = window.setTimeout(
      () => setFade(true),
      100 + index * stepMs,
    );
    return () => window.clearTimeout(timeoutId);
  }, [index, stepMs]);

  return fade;
}
