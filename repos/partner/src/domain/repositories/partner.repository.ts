import { Id } from '@tap/kernel/domain';
import { Partner } from '../model/partner.aggregate';

export abstract class PartnerRepository {
  abstract save(partner: Partner): Promise<Partner>;
  abstract findById(id: Id): Promise<Partner | null>;
  abstract findByOnboardingApprovalId(
    onboardingApprovalId: Id,
  ): Promise<Partner | null>;
}
