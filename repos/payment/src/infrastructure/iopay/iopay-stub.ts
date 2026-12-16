export const IOPAY_STUB_ACCESS_TOKEN = 'stub-iopay-session';
export const IOPAY_STUB_TOKENIZE_URL = 'stub://iopay/v1/card/tokenize/token';

export function isIopayStubEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.NODE_ENV === 'production') return false;
  const raw = env.IOPAY_STUB?.trim().toLowerCase();
  if (raw === 'false' || raw === '0') return false;
  if (raw === 'true' || raw === '1') return true;
  return env.NODE_ENV !== 'test';
}
