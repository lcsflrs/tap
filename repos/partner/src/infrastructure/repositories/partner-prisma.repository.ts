import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { Partner } from 'src/domain/model/partner.aggregate';
import { PartnerRepository } from 'src/domain/repositories/partner.repository';
import { PartnerMapper } from './partner.mapper';

@Injectable()
export class PartnerPrismaRepository extends PartnerRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async save(partner: Partner): Promise<Partner> {
    const data = PartnerMapper.toPersistence(partner);
    // A inserção com ON CONFLICT preserva a primeira aprovação concorrente.
    await this.txHost.tx.partner.createMany({
      data,
      skipDuplicates: true,
    });
    const row = await this.txHost.tx.partner.findUniqueOrThrow({
      where: { onboardingApprovalId: data.onboardingApprovalId },
    });
    return PartnerMapper.toDomain(row);
  }

  async findById(id: Id): Promise<Partner | null> {
    const row = await this.txHost.tx.partner.findUnique({
      where: { id: id.toJSON() },
    });
    return row ? PartnerMapper.toDomain(row) : null;
  }

  async findByOnboardingApprovalId(
    onboardingApprovalId: Id,
  ): Promise<Partner | null> {
    const row = await this.txHost.tx.partner.findUnique({
      where: { onboardingApprovalId: onboardingApprovalId.toJSON() },
    });
    return row ? PartnerMapper.toDomain(row) : null;
  }
}
