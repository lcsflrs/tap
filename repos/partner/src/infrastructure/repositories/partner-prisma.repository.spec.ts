import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { describe, expect, it, jest } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { Partner } from 'src/domain/model/partner.aggregate';
import { PartnerPrismaRepository } from './partner-prisma.repository';

const persistedRow = {
  id: 'partner-1',
  authSubjectId: 'auth-subject-1',
  onboardingApprovalId: 'approval-1',
  createdAt: new Date('2026-08-30T01:00:00.000Z'),
  updatedAt: new Date('2026-08-30T01:00:00.000Z'),
};

function repositoryWith(
  delegate: Record<string, unknown>,
): PartnerPrismaRepository {
  const txHost = {
    tx: { partner: delegate },
  } as unknown as TransactionHost<TransactionalAdapterPrisma>;
  return new PartnerPrismaRepository(txHost);
}

describe('PartnerPrismaRepository', () => {
  it('preserva a inserção vencedora e reidrata pela aprovação', async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 0 });
    const findUniqueOrThrow = jest.fn().mockResolvedValue(persistedRow);
    const repository = repositoryWith({ createMany, findUniqueOrThrow });
    const partner = Partner.create(
      new Id('partner-candidate'),
      new Id('auth-subject-1'),
      new Id('approval-1'),
    );

    const persisted = await repository.save(partner);

    expect(createMany).toHaveBeenCalledWith({
      data: {
        id: 'partner-candidate',
        authSubjectId: 'auth-subject-1',
        onboardingApprovalId: 'approval-1',
      },
      skipDuplicates: true,
    });
    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { onboardingApprovalId: 'approval-1' },
    });
    expect(persisted.toJSON()).toEqual({
      id: 'partner-1',
      authSubjectId: 'auth-subject-1',
      onboardingApprovalId: 'approval-1',
    });
  });

  it('consulta por Partner id e approvalId dentro do TransactionHost', async () => {
    const findUnique = jest
      .fn()
      .mockResolvedValueOnce(persistedRow)
      .mockResolvedValueOnce(persistedRow);
    const repository = repositoryWith({ findUnique });

    await expect(
      repository.findById(new Id('partner-1')),
    ).resolves.toMatchObject({ id: expect.any(Id) });
    await expect(
      repository.findByOnboardingApprovalId(new Id('approval-1')),
    ).resolves.toMatchObject({ id: expect.any(Id) });
    expect(findUnique).toHaveBeenNthCalledWith(1, {
      where: { id: 'partner-1' },
    });
    expect(findUnique).toHaveBeenNthCalledWith(2, {
      where: { onboardingApprovalId: 'approval-1' },
    });
  });

  it('preserva ausência confirmada e propaga erro técnico', async () => {
    const absent = repositoryWith({
      findUnique: jest.fn().mockResolvedValue(null),
    });
    await expect(
      absent.findById(new Id('partner-missing')),
    ).resolves.toBeNull();

    const unavailable = repositoryWith({
      findUnique: jest
        .fn()
        .mockRejectedValue(new Error('database unavailable')),
    });
    await expect(unavailable.findById(new Id('partner-1'))).rejects.toThrow(
      'database unavailable',
    );
  });
});
