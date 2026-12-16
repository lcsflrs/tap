import { Transactional } from '@nestjs-cls/transactional';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { randomUUID } from 'node:crypto';
import { Partner } from 'src/domain/model/partner.aggregate';
import { PartnerRepository } from 'src/domain/repositories/partner.repository';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type ProvisionPartnerResult = {
  partnerId: string;
};

export class ProvisionPartnerCommand implements ICommand {
  constructor(
    public readonly approvalId: string,
    public readonly authSubjectId: string,
  ) {}
}

@CommandHandler(ProvisionPartnerCommand)
export class ProvisionPartnerHandler implements ICommandHandler<
  ProvisionPartnerCommand,
  ProvisionPartnerResult
> {
  constructor(private readonly partners: PartnerRepository) {}

  @Transactional()
  async execute(
    command: ProvisionPartnerCommand,
  ): Promise<ProvisionPartnerResult> {
    const approvalId = this.toApprovalId(command.approvalId);
    const authSubjectId = this.toId(command.authSubjectId, 'authSubjectId');
    const existing = await this.partners.findByOnboardingApprovalId(approvalId);

    if (existing) {
      this.assertSameSubject(existing, authSubjectId);
      return { partnerId: existing.id.toJSON() };
    }

    const candidate = Partner.create(
      new Id(randomUUID()),
      authSubjectId,
      approvalId,
    );
    const persisted = await this.partners.save(candidate);
    this.assertSameSubject(persisted, authSubjectId);

    return { partnerId: persisted.id.toJSON() };
  }

  private toId(value: string, field: string): Id {
    try {
      return new Id(value);
    } catch {
      throw new BadRequestException(`${field} is required`);
    }
  }

  private toApprovalId(value: string): Id {
    const approvalId = this.toId(value, 'approvalId');
    if (!UUID_PATTERN.test(approvalId.toJSON())) {
      throw new BadRequestException('approvalId must be a UUID');
    }
    return approvalId;
  }

  private assertSameSubject(partner: Partner, authSubjectId: Id): void {
    if (!partner.authSubjectId.equals(authSubjectId)) {
      throw new ConflictException(
        'approvalId is already bound to a different authSubjectId',
      );
    }
  }
}
