import { AggregateRoot, DomainEvent, Id, ToJSON } from '@tap/kernel/domain';

export type PartnerSnapshot = {
  id: string;
  authSubjectId: string;
  onboardingApprovalId: string;
};

export class Partner extends AggregateRoot {
  private constructor(
    id: Id,
    private readonly _authSubjectId: Id,
    private readonly _onboardingApprovalId: Id,
  ) {
    super(id);
  }

  static create(id: Id, authSubjectId: Id, onboardingApprovalId: Id): Partner {
    Partner.assertId(id, 'Partner id');
    Partner.assertId(authSubjectId, 'Partner authSubjectId');
    Partner.assertId(onboardingApprovalId, 'Partner onboardingApprovalId');

    return new Partner(id, authSubjectId, onboardingApprovalId);
  }

  static fromJSON(json: ToJSON<Partner> | PartnerSnapshot): Partner {
    return Partner.create(
      new Id(json.id),
      new Id(json.authSubjectId),
      new Id(json.onboardingApprovalId),
    );
  }

  pullDomainEvents(): DomainEvent[] {
    const events = [...this.getUncommittedEvents()] as DomainEvent[];
    this.commit();
    return events;
  }

  get authSubjectId(): Id {
    return this._authSubjectId;
  }

  get onboardingApprovalId(): Id {
    return this._onboardingApprovalId;
  }

  toJSON(): PartnerSnapshot {
    return {
      id: this.id.toJSON(),
      authSubjectId: this._authSubjectId.toJSON(),
      onboardingApprovalId: this._onboardingApprovalId.toJSON(),
    };
  }

  private static assertId(id: Id, label: string): void {
    if (!(id instanceof Id)) {
      throw new Error(`${label} is required`);
    }
  }
}
