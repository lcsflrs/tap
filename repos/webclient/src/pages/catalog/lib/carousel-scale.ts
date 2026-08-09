const MIN_SCALE = 0.72;
/** Gap total (px) entre cards no scale mínimo e máximo. */
export const MIN_GAP = 4;
export const MAX_GAP = 20;
/** Quanto o card encolhe por “degrau” de distância do centro (maior = cai mais rápido). */
const SCALE_STEP = 0.28;
/** < 1 = encolhe mais rápido ao sair; > 1 = encolhe mais devagar no início. */
const SCALE_DISTANCE_POWER = 0.55;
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

  const eased = Math.pow(distance, SCALE_DISTANCE_POWER);
  return Math.max(MIN_SCALE, 1 - eased * SCALE_STEP);
}

/** Gap horizontal total entre dois cards, linear entre MIN_SCALE e 1. */
export function gapForScale(scale: number): number {
  const t = emphasisT(scale);
  return MIN_GAP + t * (MAX_GAP - MIN_GAP);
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
