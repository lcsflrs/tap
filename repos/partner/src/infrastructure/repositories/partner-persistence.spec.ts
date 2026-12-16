import { describe, expect, it } from 'bun:test';
import { resolve } from 'node:path';

describe('Partner persistence contract', () => {
  it('declara cardinalidade 1:N, idempotência permanente e timestamps', async () => {
    const schema = await Bun.file(
      resolve(process.cwd(), 'prisma/schema.prisma'),
    ).text();

    expect(schema).toContain('model Partner');
    expect(schema).toMatch(/authSubjectId\s+String/);
    expect(schema).toMatch(
      /onboardingApprovalId\s+String\s+@unique\(map: "Partner_onboardingApprovalId_key"\)/,
    );
    expect(schema).toContain(
      '@@index([authSubjectId], map: "Partner_authSubjectId_idx")',
    );
    expect(schema).not.toMatch(/authSubjectId\s+String\s+@unique/);
  });

  it('aplica a fundação no schema partner sem dados de Auth', async () => {
    const migration = await Bun.file(
      resolve(
        process.cwd(),
        'prisma/migrations/20260830010000_add_partner_foundation/migration.sql',
      ),
    ).text();

    expect(migration).toContain('CREATE TABLE "partner"."Partner"');
    expect(migration).toContain('"Partner_onboardingApprovalId_key"');
    expect(migration).toContain('"Partner_authSubjectId_idx"');
    expect(migration).not.toMatch(/email|cpf|password|token|googleSub/i);
  });
});
