import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../generated/prisma/client';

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
    const schema = new URL(connectionString).searchParams.get('schema') ?? 'public';
    const adapter = new PrismaPg({ connectionString }, { schema });
    this.client = new PrismaClient({ adapter });
  }

  async onModuleInit() {
    await this.client.$connect();
  }

  async onModuleDestroy() {
    await this.client.$disconnect();
  }
}
