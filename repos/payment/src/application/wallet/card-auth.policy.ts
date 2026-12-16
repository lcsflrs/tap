import { DEFAULT_CARD_AUTH_TTL_SECONDS } from 'src/domain/model/saved-card';

export { DEFAULT_CARD_AUTH_TTL_SECONDS };
export const NON_PROD_CARD_AUTH_AMOUNT_CENTS = 100;

export function expectedCardAuthAmountCents(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): number | null {
  if (nodeEnv === 'production') return null;
  return NON_PROD_CARD_AUTH_AMOUNT_CENTS;
}

export function cardAuthTtlSeconds(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = Number(
    env.CARD_AUTH_TTL_SECONDS ?? DEFAULT_CARD_AUTH_TTL_SECONDS,
  );
  if (!Number.isFinite(raw) || raw <= 0) return DEFAULT_CARD_AUTH_TTL_SECONDS;
  return Math.floor(raw);
}

export function nextCardAuthExpiresAt(
  now: Date = new Date(),
  env: NodeJS.ProcessEnv = process.env,
): Date {
  return new Date(now.getTime() + cardAuthTtlSeconds(env) * 1000);
}
