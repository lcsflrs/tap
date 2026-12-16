import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { describe, expect, it, jest } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { PartnerPrismaDirectory } from './partner-prisma.directory';

function directoryWith(findUnique: ReturnType<typeof jest.fn>) {
  const txHost = {
    tx: { partner: { findUnique } },
  } as unknown as TransactionHost<TransactionalAdapterPrisma>;
  return new PartnerPrismaDirectory(txHost);
}

describe('PartnerPrismaDirectory', () => {
  it('retorna true somente para Partner persistido', async () => {
    const found = jest.fn().mockResolvedValue({ id: 'partner-1' });
    const directory = directoryWith(found);

    await expect(directory.exists(new Id('partner-1'))).resolves.toBe(true);
    expect(found).toHaveBeenCalledWith({
      where: { id: 'partner-1' },
      select: { id: true },
    });
  });

  it('representa ausência confirmada como false', async () => {
    const directory = directoryWith(jest.fn().mockResolvedValue(null));

    await expect(directory.exists(new Id('partner-missing'))).resolves.toBe(
      false,
    );
  });

  it('propaga indisponibilidade e timeout como falha técnica', async () => {
    for (const error of [
      new Error('database unavailable'),
      new Error('statement timeout'),
    ]) {
      const directory = directoryWith(jest.fn().mockRejectedValue(error));
      await expect(directory.exists(new Id('partner-1'))).rejects.toThrow(
        error.message,
      );
    }
  });
});
