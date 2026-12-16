import { describe, expect, it } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { Partner } from 'src/domain/model/partner.aggregate';
import { PartnerMapper, PartnerPersistenceRow } from './partner.mapper';

describe('PartnerMapper', () => {
  it('mapeia somente os identificadores autorizados para persistência', () => {
    const partner = Partner.create(
      new Id('partner-1'),
      new Id('auth-subject-1'),
      new Id('approval-1'),
    );

    expect(PartnerMapper.toPersistence(partner)).toEqual({
      id: 'partner-1',
      authSubjectId: 'auth-subject-1',
      onboardingApprovalId: 'approval-1',
    });
  });

  it('reidrata o Partner sem transportar credenciais ou dados pessoais', () => {
    const row: PartnerPersistenceRow = {
      id: 'partner-1',
      authSubjectId: 'auth-subject-1',
      onboardingApprovalId: 'approval-1',
      createdAt: new Date('2026-08-30T01:00:00.000Z'),
      updatedAt: new Date('2026-08-30T01:00:00.000Z'),
    };

    expect(PartnerMapper.toDomain(row).toJSON()).toEqual({
      id: 'partner-1',
      authSubjectId: 'auth-subject-1',
      onboardingApprovalId: 'approval-1',
    });
  });
});
