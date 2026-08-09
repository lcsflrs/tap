const MIN_SCALE = 0.72;
const SCALE_STEP = 0.12;
const DOT_MIN_SCALE = 0.7;
const DOT_MAX_SCALE = 1.35;
const DOT_MIN_OPACITY = 0.35;
const DOT_MAX_OPACITY = 1;

function emphasisT(cardScale: number): number {
  return (cardScale - MIN_SCALE) / (1 - MIN_SCALE);
}

/** Progress em [0, 1] = ênfase; fora disso encolhe gradualmente. */
export function scaleForProgress(progress: number): number {
  let distance = 0;
  if (progress < 0) distance = -progress;
  else if (progress > 1) distance = progress - 1;

  return Math.max(MIN_SCALE, 1 - distance * SCALE_STEP);
}

export function opacityForScale(scale: number): number {
  return Math.min(1, 0.82 + scale * 0.18);
}

export function scaleForDot(cardScale: number): number {
  return DOT_MIN_SCALE + emphasisT(cardScale) * (DOT_MAX_SCALE - DOT_MIN_SCALE);
}

export function opacityForDot(cardScale: number): number {
  return DOT_MIN_OPACITY + emphasisT(cardScale) * (DOT_MAX_OPACITY - DOT_MIN_OPACITY);
}
