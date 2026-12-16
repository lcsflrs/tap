import { Partner } from 'src/domain/model/partner.aggregate';
import type { Prisma } from '../../../generated/prisma/client';

export type PartnerPersistenceRow = Prisma.PartnerGetPayload<
  Record<string, never>
>;

export class PartnerMapper {
  static toPersistence(partner: Partner): Prisma.PartnerCreateInput {
    return partner.toJSON();
  }

  static toDomain(row: PartnerPersistenceRow): Partner {
    return Partner.fromJSON({
      id: row.id,
      authSubjectId: row.authSubjectId,
      onboardingApprovalId: row.onboardingApprovalId,
    });
  }
}
