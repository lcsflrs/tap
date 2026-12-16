import { describe, expect, it } from 'bun:test';
import { resolve } from 'node:path';

describe('partner domain boundary', () => {
  it('mantém imports de produção restritos ao domínio e ao kernel', async () => {
    const domainRoot = resolve(process.cwd(), 'src/domain');
    const glob = new Bun.Glob('**/*.ts');

    for await (const relativePath of glob.scan(domainRoot)) {
      if (relativePath.endsWith('.spec.ts')) {
        continue;
      }

      const source = await Bun.file(resolve(domainRoot, relativePath)).text();
      const imports = [...source.matchAll(/from ['"]([^'"]+)['"]/g)].map(
        (match) => match[1],
      );

      for (const importedPath of imports) {
        expect(
          importedPath === '@tap/kernel/domain' || importedPath.startsWith('.'),
        ).toBe(true);
      }
    }
  });

  it('mantém os aggregates focados em Operation, roster e Bar', async () => {
    const operationSource = await Bun.file(
      resolve(process.cwd(), 'src/domain/model/operation.aggregate.ts'),
    ).text();
    const barSource = await Bun.file(
      resolve(process.cwd(), 'src/domain/model/bar.aggregate.ts'),
    ).text();

    expect(operationSource).not.toContain('_bars');
    expect(barSource).not.toMatch(/sellerId|Worker|catalog|sku|price|orderId/);
    expect(`${operationSource}\n${barSource}`).not.toMatch(
      /requiresValidTicket|ticketId|password|accessCode|jwt/i,
    );
  });
});
