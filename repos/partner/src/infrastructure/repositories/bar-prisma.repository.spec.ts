import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { describe, expect, it, jest } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { Bar } from 'src/domain/model/bar.aggregate';
import { ChargeActivationStatus } from 'src/domain/model/charge-activation-status.enum';
import { BarPrismaRepository } from './bar-prisma.repository';

const persistedRow = {
  id: 'bar-1',
  ownerOperationId: 'operation-1',
  chargeActivationStatus: ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
  createdAt: new Date('2026-09-02T01:00:00.000Z'),
  updatedAt: new Date('2026-09-02T01:00:00.000Z'),
};

function repositoryWith(
  delegate: Record<string, unknown>,
): BarPrismaRepository {
  const txHost = {
    tx: { bar: delegate },
  } as unknown as TransactionHost<TransactionalAdapterPrisma>;
  return new BarPrismaRepository(txHost);
}

function bar(): Bar {
  return Bar.create(new Id('bar-1'), new Id('operation-1'));
}

describe('BarPrismaRepository', () => {
  it('persiste o root pelo TransactionHost', async () => {
    const create = jest.fn().mockResolvedValue(persistedRow);
    const repository = repositoryWith({ create });

    await repository.save(bar());

    expect(create).toHaveBeenCalledWith({
      data: {
        id: 'bar-1',
        ownerOperation: { connect: { id: 'operation-1' } },
        chargeActivationStatus:
          ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
      },
    });
  });

  it('consulta por identidade e lista somente Bars do owner', async () => {
    const findUnique = jest.fn().mockResolvedValue(persistedRow);
    const findMany = jest.fn().mockResolvedValue([persistedRow]);
    const repository = repositoryWith({ findUnique, findMany });

    await expect(repository.findById(new Id('bar-1'))).resolves.toMatchObject({
      id: expect.any(Id),
    });
    await expect(
      repository.listByOwnerOperationId(new Id('operation-1')),
    ).resolves.toHaveLength(1);

    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'bar-1' } });
    expect(findMany).toHaveBeenCalledWith({
      where: { ownerOperationId: 'operation-1' },
      orderBy: { createdAt: 'asc' },
    });
  });

  it('persiste update e preserva ausência confirmada', async () => {
    const update = jest.fn().mockResolvedValue(persistedRow);
    const findUnique = jest.fn().mockResolvedValue(null);
    const repository = repositoryWith({ update, findUnique });
    const aggregate = bar();

    await repository.update(aggregate);
    await expect(
      repository.findById(new Id('bar-missing')),
    ).resolves.toBeNull();
    expect(update).toHaveBeenCalledWith({
      where: { id: 'bar-1' },
      data: {
        chargeActivationStatus:
          ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
      },
    });
  });
});
