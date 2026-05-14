import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../generated/prisma/client';

function safeDatabaseUrlMeta(raw: string): Record<string, unknown> {
  try {
    const u = new URL(raw);
    return {
      protocol: u.protocol,
      host: u.host,
      pathname: u.pathname,
      search: u.search,
      username: u.username ? '(set)' : '(empty)',
    };
  } catch {
    return { parseError: true };
  }
}

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  readonly client: PrismaClient;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString || typeof connectionString !== 'string') {
      throw new Error(
        'DATABASE_URL is missing or invalid. Ensure .env is loaded (e.g. import "dotenv/config" in main.ts).',
      );
    }
    const adapter = new PrismaPg({
      connectionString,
    });
    this.client = new PrismaClient({ adapter });
  }

  async onModuleInit() {
    await this.client.$connect();

    // #region agent log
    try {
      const dbUrlMeta = safeDatabaseUrlMeta(process.env.DATABASE_URL ?? '');
      const tables = await this.client.$queryRaw<
        { nspname: string; relname: string }[]
      >`
        SELECT n.nspname AS "nspname", c.relname AS "relname"
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relkind = 'r'
          AND n.nspname IN ('orders', 'order', 'public')
          AND c.relname IN (
            'MessageOutbox',
            'Order',
            'OrderItem',
            'OrderDomainEvent'
          )
        ORDER BY 1, 2
      `;
      const migrations = await this.client.$queryRaw<
        { migration_name: string; finished_at: Date | null }[]
      >`
        SELECT migration_name, finished_at
        FROM public."_prisma_migrations"
        ORDER BY finished_at DESC NULLS LAST
        LIMIT 8
      `;
      fetch('http://127.0.0.1:7729/ingest/3fef9350-1cc5-499d-a352-a05dafef6947', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Debug-Session-Id': '6a2a96',
        },
        body: JSON.stringify({
          sessionId: '6a2a96',
          runId: 'post-fix',
          hypothesisId: 'H1_H2_H3_H4',
          location: 'prisma.service.ts:onModuleInit',
          message: 'runtime_db_inventory',
          data: { dbUrlMeta, tables, migrations },
          timestamp: Date.now(),
        }),
      }).catch(() => {});
    } catch (e) {
      fetch('http://127.0.0.1:7729/ingest/3fef9350-1cc5-499d-a352-a05dafef6947', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Debug-Session-Id': '6a2a96',
        },
        body: JSON.stringify({
          sessionId: '6a2a96',
          hypothesisId: 'H1_H4',
          location: 'prisma.service.ts:onModuleInit',
          message: 'runtime_db_inventory_failed',
          data: {
            err: e instanceof Error ? e.message : String(e),
          },
          timestamp: Date.now(),
        }),
      }).catch(() => {});
    }
    // #endregion
  }

  async onModuleDestroy() {
    await this.client.$disconnect();
  }
}
