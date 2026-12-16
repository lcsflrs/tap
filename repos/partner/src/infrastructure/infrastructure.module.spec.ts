import { describe, expect, it } from 'bun:test';
import { resolve } from 'node:path';

describe('InfrastructureModule', () => {
  it('liga o stream partner aos adapters compartilhados do kernel', async () => {
    const source = await Bun.file(
      resolve(process.cwd(), 'src/infrastructure/infrastructure.module.ts'),
    ).text();

    expect(source).toContain("useValue: 'partnerDomainEvent'");
    expect(source).toContain('PrismaDomainEventStore');
    expect(source).toContain('PrismaOutbox');
    expect(source).toContain(
      '{ provide: OperationRepository, useExisting: OperationPrismaRepository }',
    );
    expect(source).toContain(
      '{ provide: BarRepository, useExisting: BarPrismaRepository }',
    );
    expect(source).toContain(
      '{ provide: PartnerRepository, useExisting: PartnerPrismaRepository }',
    );
    expect(source).toContain(
      '{ provide: PartnerDirectory, useExisting: PartnerPrismaDirectory }',
    );
    expect(source).toContain("from '@tap/kernel/infrastructure'");
    expect(source).toMatch(
      /provide: PartnerSellerDirectory,\s+useExisting: PartnerSellerPrismaDirectory/,
    );
    expect(source).toMatch(
      /provide: PartnerSellerRepository,\s+useExisting: PartnerSellerPrismaRepository/,
    );
  });

  it('aplica o budget transacional de cinco segundos do ADR-009', async () => {
    const source = await Bun.file(
      resolve(process.cwd(), 'src/@core/app.module.ts'),
    ).text();

    expect(source).toContain(
      'defaultTxOptions: { maxWait: 5_000, timeout: 5_000 }',
    );
  });
});
