import { Transactional } from '@nestjs-cls/transactional';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { PartnerDirectory } from 'src/domain/repositories/partner-directory';
import { PartnerSellerRepository } from 'src/domain/repositories/partner-seller.repository';

export type ProvisionPartnerSellerResult = {
  partnerId: string;
  sellerId: string;
};

/** Chamador interno: onboarding após confirmar em payment o vínculo deste par. */
export class ProvisionPartnerSellerCommand implements ICommand {
  constructor(
    public readonly partnerId: string,
    public readonly sellerId: string,
    public readonly confirmationId: string,
  ) {}
}

@CommandHandler(ProvisionPartnerSellerCommand)
export class ProvisionPartnerSellerHandler implements ICommandHandler<
  ProvisionPartnerSellerCommand,
  ProvisionPartnerSellerResult
> {
  constructor(
    private readonly partners: PartnerDirectory,
    private readonly relations: PartnerSellerRepository,
  ) {}

  @Transactional()
  async execute(
    command: ProvisionPartnerSellerCommand,
  ): Promise<ProvisionPartnerSellerResult> {
    const partnerId = this.toId(command.partnerId, 'partnerId');
    const sellerId = this.toId(command.sellerId, 'sellerId');
    const confirmationId = this.toId(command.confirmationId, 'confirmationId');
    if (!(await this.partners.exists(partnerId))) {
      throw new NotFoundException(`Partner ${command.partnerId} not found`);
    }
    await this.relations.saveConfirmed(partnerId, sellerId, confirmationId);
    return { partnerId: partnerId.toJSON(), sellerId: sellerId.toJSON() };
  }

  private toId(value: string, field: string): Id {
    try {
      return new Id(value);
    } catch {
      throw new BadRequestException(`${field} is required`);
    }
  }
}
