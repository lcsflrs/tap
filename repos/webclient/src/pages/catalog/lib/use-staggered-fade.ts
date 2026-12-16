import { useEffect, useState } from "react";

/** Entrance fade: delay `100 + index * stepMs`, or immediate when `index > 8`. */
export function useStaggeredFade(index: number, stepMs: number) {
  const immediate = index > 8;
  const [fade, setFade] = useState(immediate);

  useEffect(() => {
    if (immediate) return;

    const timeoutId = window.setTimeout(
      () => setFade(true),
      100 + index * stepMs,
    );
    return () => window.clearTimeout(timeoutId);
  }, [immediate, index, stepMs]);

  return immediate || fade;
}
