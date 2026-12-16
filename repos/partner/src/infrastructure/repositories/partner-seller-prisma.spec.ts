import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Id } from '@tap/kernel/domain';
import { describe, expect, it, jest } from 'bun:test';
import { randomUUID } from 'node:crypto';
import { PartnerSellerPrismaDirectory } from './partner-seller-prisma.directory';
import { PartnerSellerPrismaRepository } from './partner-seller-prisma.repository';

describe('PartnerSeller Prisma — P-02', () => {
  function setup() {
    const findUnique = jest.fn().mockResolvedValue(null);
    const createMany = jest.fn().mockResolvedValue({ count: 1 });
    const txHost = {
      tx: { partnerSeller: { findUnique, createMany } },
    } as unknown as TransactionHost<TransactionalAdapterPrisma>;
    return {
      findUnique,
      createMany,
      directory: new PartnerSellerPrismaDirectory(txHost),
      repository: new PartnerSellerPrismaRepository(txHost),
      partnerId: new Id(randomUUID()),
      sellerId: new Id(randomUUID()),
    };
  }

  it('R-008/R-111: consulta o par exato na transação vigente', async () => {
    const { findUnique, directory, partnerId, sellerId } = setup();
    expect(await directory.contains(partnerId, sellerId)).toBe(false);
    findUnique.mockResolvedValue({ sellerId: sellerId.toJSON() });
    expect(await directory.contains(partnerId, sellerId)).toBe(true);
    expect(findUnique).toHaveBeenLastCalledWith({
      where: {
        partnerId_sellerId: {
          partnerId: partnerId.toJSON(),
          sellerId: sellerId.toJSON(),
        },
      },
      select: { sellerId: true },
    });
  });

  it('R-022/R-091: persiste referências com conflito idempotente pelo par', async () => {
    const { createMany, repository, partnerId, sellerId } = setup();
    const confirmationId = new Id(randomUUID());
    await repository.saveConfirmed(partnerId, sellerId, confirmationId);
    expect(createMany).toHaveBeenCalledWith({
      data: {
        partnerId: partnerId.toJSON(),
        sellerId: sellerId.toJSON(),
        confirmationId: confirmationId.toJSON(),
      },
      skipDuplicates: true,
    });
  });

  it('preserva erros técnicos de leitura e escrita', async () => {
    for (const message of ['database unavailable', 'statement timeout']) {
      const {
        findUnique,
        createMany,
        directory,
        repository,
        partnerId,
        sellerId,
      } = setup();
      const error = new Error(message);
      findUnique.mockRejectedValue(error);
      await expect(directory.contains(partnerId, sellerId)).rejects.toBe(error);
      createMany.mockRejectedValue(error);
      await expect(
        repository.saveConfirmed(partnerId, sellerId, new Id(randomUUID())),
      ).rejects.toBe(error);
    }
  });
});
