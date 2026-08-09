import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const nodeRequire = createRequire(__filename);

const NEST_CLI_FALLBACKS = [
  'dist/contracts/proto/order/v1/order.proto',
  'dist/src/contracts/proto/order/v1/order.proto',
] as const;

export function resolveOrderProtoPath(): string {
  try {
    return nodeRequire.resolve('@tap/contracts/proto/order/v1/order.proto');
  } catch {
    // package export unavailable — try nest-cli copied assets
  }

  for (const relativePath of NEST_CLI_FALLBACKS) {
    const candidate = join(process.cwd(), relativePath);
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    'order.proto not found — ensure @tap/contracts proto export or nest-cli assets copy contracts/proto into dist',
  );
}
