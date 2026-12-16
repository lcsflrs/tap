import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const nodeRequire = createRequire(__filename);

const ORDER_NEST_CLI_FALLBACKS = [
  'dist/contracts/proto/order/v1/order.proto',
  'dist/src/contracts/proto/order/v1/order.proto',
] as const;

const AUTH_NEST_CLI_FALLBACKS = [
  'dist/contracts/proto/auth/v1/auth.proto',
  'dist/src/contracts/proto/auth/v1/auth.proto',
] as const;

const PAYMENT_NEST_CLI_FALLBACKS = [
  'dist/contracts/proto/payment/v1/payment.proto',
  'dist/src/contracts/proto/payment/v1/payment.proto',
] as const;

function resolveProtoPath(
  packageExport: string,
  nestCliFallbacks: readonly string[],
  label: string,
): string {
  try {
    return nodeRequire.resolve(packageExport);
  } catch {
    // package export unavailable — try nest-cli copied assets
  }

  for (const relativePath of nestCliFallbacks) {
    const candidate = join(process.cwd(), relativePath);
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `${label} not found — ensure @tap/contracts proto export or nest-cli assets copy contracts/proto into dist`,
  );
}

export function resolveOrderProtoPath(): string {
  return resolveProtoPath(
    '@tap/contracts/proto/order/v1/order.proto',
    ORDER_NEST_CLI_FALLBACKS,
    'order.proto',
  );
}

export function resolveAuthProtoPath(): string {
  return resolveProtoPath(
    '@tap/contracts/proto/auth/v1/auth.proto',
    AUTH_NEST_CLI_FALLBACKS,
    'auth.proto',
  );
}

export function resolvePaymentProtoPath(): string {
  return resolveProtoPath(
    '@tap/contracts/proto/payment/v1/payment.proto',
    PAYMENT_NEST_CLI_FALLBACKS,
    'payment.proto',
  );
}
