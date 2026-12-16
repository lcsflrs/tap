#!/usr/bin/env bun
/**
 * Migrates write-model services to import from @tap/kernel.
 * Run from repo root: bun scripts/migrate-kernel-imports.ts
 */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SERVICES = ["order", "payment", "inventory"] as const;
const ROOT = join(import.meta.dir, "..");

const REPLACEMENTS: Array<[RegExp, string]> = [
  [/from 'src\/domain\/@shared\/id'/g, "from '@tap/kernel/domain'"],
  [/from '\.\.\/@shared\/id'/g, "from '@tap/kernel/domain'"],
  [/from 'src\/domain\/@shared\/cents'/g, "from '@tap/kernel/domain'"],
  [/from '\.\.\/@shared\/cents'/g, "from '@tap/kernel/domain'"],
  [/from 'src\/domain\/@shared\/aggregate-root'/g, "from '@tap/kernel/domain'"],
  [/from '\.\.\/@shared\/aggregate-root'/g, "from '@tap/kernel/domain'"],
  [/from 'src\/domain\/@shared\/entity'/g, "from '@tap/kernel/domain'"],
  [/from '\.\.\/@shared\/entity'/g, "from '@tap/kernel/domain'"],
  [/from 'src\/domain\/@shared\/value-object'/g, "from '@tap/kernel/domain'"],
  [/from '\.\.\/@shared\/value-object'/g, "from '@tap/kernel/domain'"],
  [/from 'src\/domain\/@shared\/to-json'/g, "from '@tap/kernel/domain'"],
  [/from '\.\.\/@shared\/to-json'/g, "from '@tap/kernel/domain'"],
  [/from 'src\/domain\/events\/domain-event'/g, "from '@tap/kernel/domain'"],
  [/from '\.\.\/events\/domain-event'/g, "from '@tap/kernel/domain'"],
  [/from 'src\/domain\/events\/domain-event\.store'/g, "from '@tap/kernel/domain'"],
  [/from 'src\/domain\/outbox\/outbox'/g, "from '@tap/kernel/domain'"],
  [
    /from 'src\/domain\/processed-inbound\/processed-inbound-event\.repository'/g,
    "from '@tap/kernel/domain'",
  ],
  [
    /from '\.\.\/domain\/processed-inbound\/processed-inbound-event\.repository'/g,
    "from '@tap/kernel/domain'",
  ],
  [
    /from 'src\/application\/@shared\/domain-event\.envelope'/g,
    "from '@tap/kernel/application'",
  ],
  [
    /from 'src\/application\/@shared\/domain-event\.publisher'/g,
    "from '@tap/kernel/application'",
  ],
  [
    /from '\.\.\/@shared\/domain-event\.envelope'/g,
    "from '@tap/kernel/application'",
  ],
  [
    /from '\.\.\/\.\.\/@shared\/domain-event\.envelope'/g,
    "from '@tap/kernel/application'",
  ],
  [
    /from '\.\.\/@shared\/domain-event\.publisher'/g,
    "from '@tap/kernel/application'",
  ],
  [
    /from '\.\.\/\.\.\/@shared\/domain-event\.publisher'/g,
    "from '@tap/kernel/application'",
  ],
  [
    /from '\.\.\/infrastructure\/filters\/all-exceptions\.filter'/g,
    "from '@tap/kernel/infrastructure'",
  ],
  [
    /from '\.\.\/\.\.\/infrastructure\/filters\/all-exceptions\.filter'/g,
    "from '@tap/kernel/infrastructure'",
  ],
  [
    /from 'src\/infrastructure\/rabbitmq\/rabbitmq\.service'/g,
    "from '@tap/kernel/infrastructure'",
  ],
  [
    /from '\.\.\/infrastructure\/rabbitmq\/rabbitmq\.service'/g,
    "from '@tap/kernel/infrastructure'",
  ],
  [
    /from 'src\/infrastructure\/processed-inbound\/prisma-processed-inbound-event\.repository'/g,
    "from '@tap/kernel/infrastructure'",
  ],
];

function walk(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) files.push(...walk(p));
    else if (e.name.endsWith(".ts")) files.push(p);
  }
  return files;
}

let changed = 0;
for (const service of SERVICES) {
  const srcDir = join(ROOT, "repos", service, "src");
  for (const file of walk(srcDir)) {
    if (
      file.includes("infrastructure/prisma/prisma") ||
      file.includes("infrastructure/outbox/") ||
      file.includes("infrastructure/rabbitmq/") ||
      file.includes("infrastructure/events/prisma-domain") ||
      file.includes("infrastructure/processed-inbound/prisma-processed") ||
      file.includes("infrastructure/filters/all-exceptions") ||
      file.includes("domain/@shared/") ||
      file.includes("domain/events/domain-event") ||
      file.includes("domain/outbox/outbox") ||
      file.includes("domain/processed-inbound/") ||
      file.includes("application/@shared/domain-event")
    ) {
      continue;
    }
    let content = readFileSync(file, "utf8");
    const original = content;
    for (const [pattern, replacement] of REPLACEMENTS) {
      content = content.replace(pattern, replacement);
    }
    if (content !== original) {
      writeFileSync(file, content);
      changed++;
    }
  }
}
console.log(`Updated ${changed} files`);
