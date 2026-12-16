import { describe, expect, it } from 'bun:test';
import { resolve } from 'node:path';

describe('Operation and Bar persistence contract', () => {
  it('declara ownership, unicidade e enums compatíveis com o domínio', async () => {
    const schema = await Bun.file(
      resolve(process.cwd(), 'prisma/schema.prisma'),
    ).text();

    expect(schema).toContain('model Operation');
    expect(schema).toContain('model Bar');
    expect(schema).toContain(
      '@@unique([partnerId, name], map: "Operation_partnerId_name_key")',
    );
    expect(schema).toContain(
      'ownerOperation Operation @relation(fields: [ownerOperationId], references: [id], onDelete: Restrict)',
    );
    expect(schema).toMatch(
      /enum OperationKind\s*{[^}]*ESTABLISHMENT[^}]*EVENT/s,
    );
    expect(schema).toMatch(
      /enum ChargeActivationStatus\s*{[^}]*NOT_ACTIVATED_FOR_CHARGING[^}]*ACTIVATED_FOR_CHARGING/s,
    );
  });

  it('aplica tabelas, índices e FKs no schema partner', async () => {
    const migration = await Bun.file(
      resolve(
        process.cwd(),
        'prisma/migrations/20260902010000_add_operation_and_bar/migration.sql',
      ),
    ).text();

    expect(migration).toContain('CREATE TABLE "partner"."Operation"');
    expect(migration).toContain('CREATE TABLE "partner"."Bar"');
    expect(migration).toContain('"Operation_partnerId_name_key"');
    expect(migration).toContain('"Operation_partnerId_fkey"');
    expect(migration).toContain('"Bar_ownerOperationId_fkey"');
  });

  it('mantém o estado desta etapa focado em Operation e Bar', async () => {
    const schema = await Bun.file(
      resolve(process.cwd(), 'prisma/schema.prisma'),
    ).text();
    const barBlock = schema.match(/model Bar\s*{[\s\S]*?\n}/)?.[0] ?? '';

    expect(barBlock).not.toMatch(/sellerId|worker|catalog|sku|price|ticket/i);
    expect(schema).not.toMatch(/model\s+(Store|Shop|Ticket)/);
  });
});
