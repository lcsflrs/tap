import 'reflect-metadata';
import {
  ClsPluginTransactional,
  TransactionHost,
} from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Module } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import { Id } from '@tap/kernel/domain';
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { ClsModule } from 'nestjs-cls';
import { randomUUID } from 'node:crypto';
import { Client, Pool } from 'pg';
import { PrismaClient } from '../generated/prisma/client';
import {
  ProvisionPartnerSellerCommand,
  ProvisionPartnerSellerHandler,
} from '../src/application/partner/commands/provision-partner-seller.handler';
import { PartnerPrismaDirectory } from '../src/infrastructure/repositories/partner-prisma.directory';
import { PartnerSellerPrismaDirectory } from '../src/infrastructure/repositories/partner-seller-prisma.directory';
import { PartnerSellerPrismaRepository } from '../src/infrastructure/repositories/partner-seller-prisma.repository';

const adminUrl = process.env.PARTNER_SELLER_TEST_ADMIN_DATABASE_URL;
const databaseTests = adminUrl ? describe : describe.skip;

// Cada execução cria um banco exclusivo e o preserva para inspeção.
databaseTests('P-02 PostgreSQL + CLS real', () => {
  let prisma: PrismaClient;
  let pool: Pool;
  let module: TestingModule;
  let txHost: TransactionHost<TransactionalAdapterPrisma>;
  let partners: PartnerPrismaDirectory;
  let relations: PartnerSellerPrismaRepository;
  let directory: PartnerSellerPrismaDirectory;
  let handler: ProvisionPartnerSellerHandler;

  beforeAll(async () => {
    const name = `tap_p02_${randomUUID().replaceAll('-', '')}`;
    const admin = new Client({ connectionString: adminUrl });
    try {
      await admin.connect();
      await admin.query(`CREATE DATABASE "${name}"`);
    } finally {
      await admin.end();
    }
    const url = new URL(adminUrl!);
    url.pathname = `/${name}`;
    url.searchParams.set('schema', 'partner');
    const migration = Bun.spawnSync(
      ['bun', 'x', 'prisma', 'migrate', 'deploy'],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: url.toString() },
        stdout: 'pipe',
        stderr: 'pipe',
      },
    );
    if (migration.exitCode !== 0) {
      throw new Error(new TextDecoder().decode(migration.stderr));
    }
    pool = new Pool({ connectionString: url.toString() });
    prisma = new PrismaClient({
      adapter: new PrismaPg(pool, { schema: 'partner' }),
    });
    await prisma.$connect();
    @Module({
      providers: [{ provide: PrismaClient, useValue: prisma }],
      exports: [PrismaClient],
    })
    class TestPrismaModule {}
    module = await Test.createTestingModule({
      imports: [
        ClsModule.forRoot({
          plugins: [
            new ClsPluginTransactional({
              imports: [TestPrismaModule],
              adapter: new TransactionalAdapterPrisma({
                prismaInjectionToken: PrismaClient,
                defaultTxOptions: { maxWait: 5_000, timeout: 5_000 },
                sqlFlavor: 'postgresql',
              }),
            }),
          ],
        }),
      ],
    }).compile();
    await module.init();
    txHost = module.get(TransactionHost);
    partners = new PartnerPrismaDirectory(txHost);
    relations = new PartnerSellerPrismaRepository(txHost);
    directory = new PartnerSellerPrismaDirectory(txHost);
    handler = new ProvisionPartnerSellerHandler(partners, relations);
    process.stdout.write(`P-02 test database retained: ${name}\n`);
  }, 60_000);

  afterAll(async () => {
    await module?.close();
    await prisma?.$disconnect();
    await pool?.end();
  });

  async function partnerId(): Promise<string> {
    const row = await prisma.partner.create({
      data: {
        authSubjectId: randomUUID(),
        onboardingApprovalId: randomUUID(),
      },
    });
    return row.id;
  }

  it('R-005/R-008/R-111: vários Sellers e consulta isolada por Partner', async () => {
    const owner = await partnerId();
    const other = await partnerId();
    const sellers = [randomUUID(), randomUUID()];
    for (const seller of sellers) {
      await handler.execute(
        new ProvisionPartnerSellerCommand(owner, seller, randomUUID()),
      );
      expect(await directory.contains(new Id(owner), new Id(seller))).toBe(
        true,
      );
      expect(await directory.contains(new Id(other), new Id(seller))).toBe(
        false,
      );
    }
    expect(await directory.contains(new Id(owner), new Id(randomUUID()))).toBe(
      false,
    );
    expect(
      await directory.contains(new Id(randomUUID()), new Id(sellers[0])),
    ).toBe(false);
    expect(
      await prisma.partnerSeller.count({ where: { partnerId: owner } }),
    ).toBe(2);
  });

  it('preserva primeira confirmação e timestamp em repetição e concorrência', async () => {
    const owner = await partnerId();
    const command = new ProvisionPartnerSellerCommand(
      owner,
      randomUUID(),
      randomUUID(),
    );
    const results = await Promise.all(
      Array.from({ length: 4 }, () => handler.execute(command)),
    );
    expect(
      results.every(
        (result) =>
          result.partnerId === owner && result.sellerId === command.sellerId,
      ),
    ).toBe(true);
    const before = await prisma.partnerSeller.findMany({
      where: { partnerId: owner },
    });
    await handler.execute(
      new ProvisionPartnerSellerCommand(owner, command.sellerId, randomUUID()),
    );
    const after = await prisma.partnerSeller.findMany({
      where: { partnerId: owner },
    });
    expect(after).toEqual(before);
    expect(after).toHaveLength(1);
    expect(after[0].confirmationId).toBe(command.confirmationId);
  });

  it('exige Partner tanto no handler quanto na FK', async () => {
    const owner = randomUUID();
    const seller = randomUUID();
    await expect(
      handler.execute(
        new ProvisionPartnerSellerCommand(owner, seller, randomUUID()),
      ),
    ).rejects.toThrow(/Partner .* not found/);
    await expect(
      relations.saveConfirmed(
        new Id(owner),
        new Id(seller),
        new Id(randomUUID()),
      ),
    ).rejects.toThrow();
    expect(await directory.contains(new Id(owner), new Id(seller))).toBe(false);
  });

  it('reverte a relação quando ocorre falha após a escrita', async () => {
    const owner = await partnerId();
    const command = new ProvisionPartnerSellerCommand(
      owner,
      randomUUID(),
      randomUUID(),
    );
    const failing = new ProvisionPartnerSellerHandler(partners, {
      saveConfirmed: async (...args) => {
        await relations.saveConfirmed(...args);
        expect(await directory.contains(args[0], args[1])).toBe(true);
        throw new Error('injected persistence failure');
      },
    });
    let failure: unknown;
    try {
      await failing.execute(command);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toContain(
      'injected persistence failure',
    );
    expect(
      await directory.contains(new Id(owner), new Id(command.sellerId)),
    ).toBe(false);
    await handler.execute(command);
    expect(
      await directory.contains(new Id(owner), new Id(command.sellerId)),
    ).toBe(true);
  });

  it('propaga statement timeout real e reverte a escrita', async () => {
    const owner = await partnerId();
    const command = new ProvisionPartnerSellerCommand(
      owner,
      randomUUID(),
      randomUUID(),
    );
    const timed = new ProvisionPartnerSellerHandler(partners, {
      saveConfirmed: async (...args) => {
        await relations.saveConfirmed(...args);
        await txHost.tx.$executeRawUnsafe(
          "SET LOCAL statement_timeout = '30ms'",
        );
        await txHost.tx.$queryRawUnsafe('SELECT pg_sleep(0.2)::text');
      },
    });
    let failure: unknown;
    try {
      await timed.execute(command);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toContain('statement timeout');
    expect(
      await directory.contains(new Id(owner), new Id(command.sellerId)),
    ).toBe(false);
  });

  it('R-022/R-091: armazena somente as referências e instante da relação', async () => {
    const owner = await partnerId();
    await handler.execute(
      new ProvisionPartnerSellerCommand(owner, randomUUID(), randomUUID()),
    );
    const row = await prisma.partnerSeller.findFirstOrThrow({
      where: { partnerId: owner },
    });
    expect(Object.keys(row).sort()).toEqual([
      'confirmationId',
      'createdAt',
      'partnerId',
      'sellerId',
    ]);
    expect(await prisma.operation.count({ where: { partnerId: owner } })).toBe(
      0,
    );
    expect(await prisma.partnerDomainEvent.count()).toBe(0);
    expect(await prisma.messageOutbox.count()).toBe(0);
  });
});
