import { describe, expect, it } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { Partner } from './partner.aggregate';

describe('Partner aggregate', () => {
  it('preserva a identidade de negócio, o subject opaco e a aprovação', () => {
    const partner = Partner.create(
      new Id('partner-1'),
      new Id('auth-subject-1'),
      new Id('approval-1'),
    );

    expect(partner.toJSON()).toEqual({
      id: 'partner-1',
      authSubjectId: 'auth-subject-1',
      onboardingApprovalId: 'approval-1',
    });
    expect(partner.pullDomainEvents()).toEqual([]);
  });

  it('reidrata a mesma identidade sem emitir evento cadastral', () => {
    const snapshot = {
      id: 'partner-1',
      authSubjectId: 'auth-subject-1',
      onboardingApprovalId: 'approval-1',
    };

    const rehydrated = Partner.fromJSON(snapshot);

    expect(rehydrated.toJSON()).toEqual(snapshot);
    expect(rehydrated.pullDomainEvents()).toEqual([]);
  });

  it('exige os três identificadores opacos', () => {
    expect(() =>
      Partner.create(
        undefined as unknown as Id,
        new Id('auth-subject-1'),
        new Id('approval-1'),
      ),
    ).toThrow(/Partner id is required/);
    expect(() =>
      Partner.create(
        new Id('partner-1'),
        undefined as unknown as Id,
        new Id('approval-1'),
      ),
    ).toThrow(/authSubjectId is required/);
    expect(() =>
      Partner.create(
        new Id('partner-1'),
        new Id('auth-subject-1'),
        undefined as unknown as Id,
      ),
    ).toThrow(/onboardingApprovalId is required/);
  });
});
