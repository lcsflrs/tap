import { PrismaModule, extractSchemaFromUrl } from '@tap/kernel/infrastructure';
import type { PrismaModuleOptions } from '@tap/kernel/infrastructure';
import { PrismaClient } from '../../../generated/prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString || typeof connectionString !== 'string') {
  throw new Error(
    'DATABASE_URL is missing or invalid. Ensure .env is loaded (e.g. import "dotenv/config" in main.ts).',
  );
}

export const InventoryPrismaModule = PrismaModule.forRoot({
  connectionString,
  schema: extractSchemaFromUrl(connectionString),
  Client: PrismaClient as unknown as PrismaModuleOptions['Client'],
});
