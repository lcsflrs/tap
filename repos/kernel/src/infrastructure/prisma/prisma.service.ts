import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PRISMA_MODULE_OPTIONS, PrismaModuleOptions } from './prisma.tokens';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  readonly client: Record<string, unknown>;

  constructor(
    @Inject(PRISMA_MODULE_OPTIONS)
    private readonly options: PrismaModuleOptions,
  ) {
    const { connectionString, schema, Client } = options;
    const adapter = new PrismaPg({ connectionString }, { schema });
    this.client = new Client({ adapter });
  }

  async onModuleInit() {
    const client = this.client as { $connect(): Promise<void> };
    await client.$connect();
  }

  async onModuleDestroy() {
    const client = this.client as { $disconnect(): Promise<void> };
    await client.$disconnect();
  }
}
