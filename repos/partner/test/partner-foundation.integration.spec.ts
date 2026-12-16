import 'reflect-metadata';
import {
  ClsPluginTransactional,
  TransactionHost,
} from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { ConflictException, Module } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  setDefaultTimeout,
} from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { ClsModule } from 'nestjs-cls';
import { randomUUID } from 'node:crypto';
import { Client, Pool } from 'pg';
import { PrismaClient } from '../generated/prisma/client';
import {
  ProvisionPartnerCommand,
  ProvisionPartnerHandler,
} from '../src/application/partner/commands/provision-partner.handler';
import {
  CreateEstablishmentCommand,
  CreateEstablishmentHandler,
} from '../src/application/operation/commands/create-establishment.handler';
import {
  CreateBarCommand,
  CreateBarHandler,
} from '../src/application/bar/commands/create-bar.handler';
import { Bar } from '../src/domain/model/bar.aggregate';
import { ChargeActivationStatus } from '../src/domain/model/charge-activation-status.enum';
import { Partner } from '../src/domain/model/partner.aggregate';
import { BarRepository } from '../src/domain/repositories/bar.repository';
import { PartnerRepository } from '../src/domain/repositories/partner.repository';
import { BarPrismaRepository } from '../src/infrastructure/repositories/bar-prisma.repository';
import { OperationPrismaRepository } from '../src/infrastructure/repositories/operation-prisma.repository';
import { PartnerPrismaDirectory } from '../src/infrastructure/repositories/partner-prisma.directory';
import { PartnerPrismaRepository } from '../src/infrastructure/repositories/partner-prisma.repository';

const adminDatabaseUrl = process.env.PARTNER_TEST_ADMIN_DATABASE_URL;
const describeWithDatabase = adminDatabaseUrl ? describe : describe.skip;
setDefaultTimeout(30_000);

async function expectFailure(
  pending: Promise<unknown>,
  message: string | RegExp,
): Promise<void> {
  let failure: unknown;
  try {
    await pending;
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(Error);
  expect((failure as Error).message).toMatch(message);
}

function databaseUrlFor(adminUrl: string, databaseName: string): string {
  const url = new URL(adminUrl);
  url.pathname = `/${databaseName}`;
  url.searchParams.set('schema', 'partner');
  return url.toString();
}

function runMigrations(databaseUrl: string): void {
  const result = Bun.spawnSync(['bun', 'x', 'prisma', 'migrate', 'deploy'], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdout: 'pipe',
    stderr: 'pipe',
  });
  if (result.exitCode !== 0) {
    const decoder = new TextDecoder();
    throw new Error(
      `Prisma migration failed:\n${decoder.decode(result.stdout)}\n${decoder.decode(result.stderr)}`,
    );
  }
}

describeWithDatabase('Partner, Operation and Bar integration', () => {
  const databaseName = `tap_step3_${randomUUID().replaceAll('-', '')}`;
  let admin: Client;
  let module: TestingModule;
  let pool: Pool;
  let prisma: PrismaClient;
  let repository: PartnerPrismaRepository;
  let directory: PartnerPrismaDirectory;
  let handler: ProvisionPartnerHandler;
  let operationRepository: OperationPrismaRepository;
  let barRepository: BarPrismaRepository;
  let createEstablishment: CreateEstablishmentHandler;
  let createBar: CreateBarHandler;

  beforeAll(async () => {
    if (!adminDatabaseUrl) {
      return;
    }

    admin = new Client({ connectionString: adminDatabaseUrl });
    await admin.connect();
    await admin.query(`CREATE DATABASE "${databaseName}"`);
    process.stdout.write(`Step 3 test database retained: ${databaseName}\n`);

    const databaseUrl = databaseUrlFor(adminDatabaseUrl, databaseName);
    runMigrations(databaseUrl);

    pool = new Pool({ connectionString: databaseUrl });
    const adapter = new PrismaPg(pool, { schema: 'partner' });
    prisma = new PrismaClient({ adapter });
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
    const txHost =
      module.get<TransactionHost<TransactionalAdapterPrisma>>(TransactionHost);
    repository = new PartnerPrismaRepository(txHost);
    directory = new PartnerPrismaDirectory(txHost);
    handler = new ProvisionPartnerHandler(repository);
    operationRepository = new OperationPrismaRepository(txHost);
    barRepository = new BarPrismaRepository(txHost);
    createEstablishment = new CreateEstablishmentHandler(
      directory,
      operationRepository,
      barRepository,
    );
    createBar = new CreateBarHandler(operationRepository, barRepository);
  }, 60_000);

  beforeEach(async () => {
    await prisma.bar.deleteMany();
    await prisma.operation.deleteMany();
    await prisma.partner.deleteMany();
  });

  afterAll(async () => {
    await module?.close();
    await prisma?.$disconnect();
    await pool?.end();

    if (!admin) {
      return;
    }
    await admin.end();
  });

  it('aplica as migrations em banco limpo e distingue presença de ausência', async () => {
    expect(await prisma.partner.count()).toBe(0);
    expect(await directory.exists(new Id(randomUUID()))).toBe(false);

    const approvalId = randomUUID();
    const authSubjectId = `auth-${randomUUID()}`;
    const result = await handler.execute(
      new ProvisionPartnerCommand(approvalId, authSubjectId),
    );

    expect(await directory.exists(new Id(result.partnerId))).toBe(true);
    expect(
      await prisma.partner.findUnique({ where: { id: result.partnerId } }),
    ).toMatchObject({
      id: result.partnerId,
      authSubjectId,
      onboardingApprovalId: approvalId,
    });
  });

  it('preserva idempotência e a cardinalidade AuthSubject 1:N Partner', async () => {
    const authSubjectId = `auth-${randomUUID()}`;
    const firstApproval = randomUUID();
    const secondApproval = randomUUID();

    const first = await handler.execute(
      new ProvisionPartnerCommand(firstApproval, authSubjectId),
    );
    const replay = await handler.execute(
      new ProvisionPartnerCommand(firstApproval, authSubjectId),
    );
    const second = await handler.execute(
      new ProvisionPartnerCommand(secondApproval, authSubjectId),
    );

    expect(replay).toEqual(first);
    expect(second.partnerId).not.toBe(first.partnerId);
    expect(await prisma.partner.count({ where: { authSubjectId } })).toBe(2);
  });

  async function provisionConcurrently(commands: ProvisionPartnerCommand[]) {
    const originalFind = repository.findByOnboardingApprovalId;
    let release!: () => void;
    const allRead = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reads = 0;
    // Cada chamada observa a aprovação disponível antes da disputa pela escrita.
    repository.findByOnboardingApprovalId = async (id) => {
      const existing = await originalFind.call(repository, id);
      reads += 1;
      if (reads === commands.length) release();
      await allRead;
      return existing;
    };
    return Promise.allSettled(
      commands.map((command) => handler.execute(command)),
    ).finally(() => {
      repository.findByOnboardingApprovalId = originalFind;
    });
  }

  it('resolve retries concorrentes em uma única identidade estável', async () => {
    const approvalId = randomUUID();
    const command = new ProvisionPartnerCommand(
      approvalId,
      `auth-${randomUUID()}`,
    );

    const results = await provisionConcurrently(
      Array.from({ length: 4 }, () => command),
    );
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(4);
    const ids = results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value.partnerId] : [],
    );
    expect(new Set(ids).size).toBe(1);
    expect(
      await prisma.partner.count({
        where: { onboardingApprovalId: approvalId },
      }),
    ).toBe(1);
    const before = await prisma.partner.findUniqueOrThrow({
      where: { onboardingApprovalId: approvalId },
    });
    expect(await handler.execute(command)).toEqual({ partnerId: before.id });
    // Exercita também a repetição na porta de escrita após o commit vencedor.
    const saved = await repository.save(
      Partner.create(
        new Id(randomUUID()),
        new Id(command.authSubjectId),
        new Id(approvalId),
      ),
    );
    expect(saved.id.toJSON()).toBe(before.id);
    expect(
      await prisma.partner.findUniqueOrThrow({
        where: { onboardingApprovalId: approvalId },
      }),
    ).toEqual(before);
  });

  it('recusa subjects concorrentes para a mesma aprovação', async () => {
    const approvalId = randomUUID();
    const commands = [
      new ProvisionPartnerCommand(approvalId, `auth-${randomUUID()}`),
      new ProvisionPartnerCommand(approvalId, `auth-${randomUUID()}`),
    ];
    const results = await provisionConcurrently(commands);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
    expect(
      await prisma.partner.count({
        where: { onboardingApprovalId: approvalId },
      }),
    ).toBe(1);
    const winner = results.findIndex((result) => result.status === 'fulfilled');
    const row = await prisma.partner.findUniqueOrThrow({
      where: { onboardingApprovalId: approvalId },
    });
    expect(row.authSubjectId).toBe(commands[winner].authSubjectId);
    for (const result of results) {
      if (result.status === 'rejected') {
        expect(result.reason).toBeInstanceOf(ConflictException);
        expect(result.reason.message).toContain('different authSubjectId');
      }
    }
    await expectFailure(
      handler.execute(commands[1 - winner]),
      /different authSubjectId/,
    );
    expect(
      await prisma.partner.findUniqueOrThrow({
        where: { onboardingApprovalId: approvalId },
      }),
    ).toEqual(row);
  });

  it('reverte a linha persistida quando o provisionamento falha', async () => {
    const approvalId = randomUUID();
    const requestedSubject = new Id(`auth-${randomUUID()}`);

    class FaultAfterSaveRepository extends PartnerRepository {
      async save(partner: Partner): Promise<Partner> {
        const persisted = await repository.save(partner);
        return Partner.create(
          persisted.id,
          new Id(`auth-${randomUUID()}`),
          persisted.onboardingApprovalId,
        );
      }

      findById(id: Id): Promise<Partner | null> {
        return repository.findById(id);
      }

      findByOnboardingApprovalId(id: Id): Promise<Partner | null> {
        return repository.findByOnboardingApprovalId(id);
      }
    }

    const failingHandler = new ProvisionPartnerHandler(
      new FaultAfterSaveRepository(),
    );
    await expectFailure(
      failingHandler.execute(
        new ProvisionPartnerCommand(approvalId, requestedSubject.toJSON()),
      ),
      /different authSubjectId/,
    );
    expect(
      await prisma.partner.count({
        where: { onboardingApprovalId: approvalId },
      }),
    ).toBe(0);
  });

  it('cria ESTABLISHMENT e primeiro Bar no mesmo commit', async () => {
    const partner = await handler.execute(
      new ProvisionPartnerCommand(randomUUID(), `auth-${randomUUID()}`),
    );

    const result = await createEstablishment.execute(
      new CreateEstablishmentCommand(partner.partnerId, 'Operação Central'),
    );

    expect(
      await prisma.operation.findUnique({
        where: { id: result.operationId },
      }),
    ).toMatchObject({
      id: result.operationId,
      partnerId: partner.partnerId,
      name: 'Operação Central',
      kind: 'ESTABLISHMENT',
      sellerId: null,
    });
    expect(
      await prisma.bar.findUnique({ where: { id: result.initialBarId } }),
    ).toMatchObject({
      id: result.initialBarId,
      ownerOperationId: result.operationId,
      chargeActivationStatus: 'NOT_ACTIVATED_FOR_CHARGING',
    });
    expect(
      await barRepository.listByOwnerOperationId(new Id(result.operationId)),
    ).toHaveLength(1);
    const operation = await operationRepository.findById(
      new Id(result.operationId),
    );
    expect(operation?.toJSON()).toMatchObject({
      id: result.operationId,
      partnerId: partner.partnerId,
      name: 'Operação Central',
      kind: 'ESTABLISHMENT',
      sellerId: null,
      workers: [],
    });
    const bar = await barRepository.findById(new Id(result.initialBarId));
    expect(bar?.toJSON()).toEqual({
      id: result.initialBarId,
      ownerOperationId: result.operationId,
      chargeActivationStatus: ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
    });
    expect(operation?.pullDomainEvents()).toEqual([]);
    expect(bar?.pullDomainEvents()).toEqual([]);
    expect(await prisma.partnerDomainEvent.count()).toBe(0);
    expect(await prisma.messageOutbox.count()).toBe(0);
  });

  it('preserva o banco quando o Partner informado está ausente', async () => {
    await expectFailure(
      createEstablishment.execute(
        new CreateEstablishmentCommand(randomUUID(), 'Operação'),
      ),
      /Partner .* not found/,
    );

    expect(await prisma.operation.count()).toBe(0);
    expect(await prisma.bar.count()).toBe(0);
  });

  it('permite o mesmo nome exato em Partners distintos', async () => {
    const [partnerA, partnerB] = await Promise.all([
      handler.execute(
        new ProvisionPartnerCommand(randomUUID(), `auth-${randomUUID()}`),
      ),
      handler.execute(
        new ProvisionPartnerCommand(randomUUID(), `auth-${randomUUID()}`),
      ),
    ]);
    await Promise.all([
      createEstablishment.execute(
        new CreateEstablishmentCommand(partnerA.partnerId, 'Operação'),
      ),
      createEstablishment.execute(
        new CreateEstablishmentCommand(partnerB.partnerId, 'Operação'),
      ),
    ]);

    expect(await prisma.operation.count()).toBe(2);
    expect(await prisma.bar.count()).toBe(2);
  });

  it('mantém uma única Operation e um único Bar ao repetir o nome no Partner', async () => {
    const partner = await handler.execute(
      new ProvisionPartnerCommand(randomUUID(), `auth-${randomUUID()}`),
    );

    await createEstablishment.execute(
      new CreateEstablishmentCommand(partner.partnerId, 'Operação'),
    );
    await expectFailure(
      createEstablishment.execute(
        new CreateEstablishmentCommand(partner.partnerId, 'Operação'),
      ),
      /already used by this Partner/,
    );

    expect(await prisma.operation.count()).toBe(1);
    expect(await prisma.bar.count()).toBe(1);
  });

  it('protege concorrência de nome com a chave única do banco', async () => {
    const partner = await handler.execute(
      new ProvisionPartnerCommand(randomUUID(), `auth-${randomUUID()}`),
    );
    const command = new CreateEstablishmentCommand(
      partner.partnerId,
      'Operação Concorrente',
    );
    const originalExists = operationRepository.existsByPartnerAndName;
    let release!: () => void;
    const allChecked = new Promise<void>((resolve) => {
      release = resolve;
    });
    let checks = 0;
    // Todas as transações observam o nome disponível antes de disputar o INSERT.
    operationRepository.existsByPartnerAndName = async (...args) => {
      const exists = await originalExists.call(operationRepository, ...args);
      checks += 1;
      if (checks === 4) release();
      await allChecked;
      return exists;
    };
    const results = await Promise.allSettled(
      Array.from({ length: 4 }, () => createEstablishment.execute(command)),
    ).finally(() => {
      operationRepository.existsByPartnerAndName = originalExists;
    });

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(3);
    expect(await prisma.operation.count()).toBe(1);
    expect(await prisma.bar.count()).toBe(1);
    for (const result of results) {
      if (result.status === 'rejected') {
        expect(result.reason).toMatchObject({ code: 'P2002' });
      }
    }
  });

  it('R-110: preserva o nome fornecido e compara por igualdade exata', async () => {
    const partner = await handler.execute(
      new ProvisionPartnerCommand(randomUUID(), randomUUID()),
    );
    const names = ['Central', 'central', ' Central '];
    for (const name of names) {
      const result = await createEstablishment.execute(
        new CreateEstablishmentCommand(partner.partnerId, name),
      );
      const operation = await operationRepository.findById(
        new Id(result.operationId),
      );
      expect(operation?.name.toJSON()).toBe(name);
    }
    expect(await prisma.operation.count()).toBe(3);
    expect(await prisma.bar.count()).toBe(3);
  });

  it('reverte Operation e Bar quando a persistência do primeiro Bar falha', async () => {
    const partner = await handler.execute(
      new ProvisionPartnerCommand(randomUUID(), `auth-${randomUUID()}`),
    );

    class FaultAfterSaveBarRepository extends BarRepository {
      constructor(private readonly delegate: BarRepository) {
        super();
      }

      async save(bar: Bar): Promise<void> {
        await this.delegate.save(bar);
        throw new Error('bar persistence failed');
      }

      update(bar: Bar): Promise<void> {
        return this.delegate.update(bar);
      }

      findById(id: Id): Promise<Bar | null> {
        return this.delegate.findById(id);
      }

      listByOwnerOperationId(ownerOperationId: Id): Promise<Bar[]> {
        return this.delegate.listByOwnerOperationId(ownerOperationId);
      }
    }

    const failingHandler = new CreateEstablishmentHandler(
      directory,
      operationRepository,
      new FaultAfterSaveBarRepository(barRepository),
    );

    await expectFailure(
      failingHandler.execute(
        new CreateEstablishmentCommand(partner.partnerId, 'Operação'),
      ),
      'bar persistence failed',
    );
    expect(await prisma.operation.count()).toBe(0);
    expect(await prisma.bar.count()).toBe(0);
  });

  it('adiciona Bar à ESTABLISHMENT existente sem criar outra Operation', async () => {
    const partner = await handler.execute(
      new ProvisionPartnerCommand(randomUUID(), `auth-${randomUUID()}`),
    );
    const establishment = await createEstablishment.execute(
      new CreateEstablishmentCommand(partner.partnerId, 'Operação'),
    );

    const additional = await createBar.execute(
      new CreateBarCommand(establishment.operationId),
    );

    expect(additional.ownerOperationId).toBe(establishment.operationId);
    expect(await prisma.operation.count()).toBe(1);
    expect(
      await prisma.bar.count({
        where: { ownerOperationId: establishment.operationId },
      }),
    ).toBe(2);
  });

  it('preserva o estado ao solicitar Bar para owner Operation ausente', async () => {
    await expectFailure(
      createBar.execute(new CreateBarCommand(randomUUID())),
      /Operation .* not found/,
    );

    expect(await prisma.operation.count()).toBe(0);
    expect(await prisma.bar.count()).toBe(0);
  });
});
