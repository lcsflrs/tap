import { Transactional } from '@nestjs-cls/transactional';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { BarRepository } from 'src/domain/repositories/bar.repository';
import { OperationRepository } from 'src/domain/repositories/operation.repository';
import { PartnerDirectory } from 'src/domain/repositories/partner-directory';
import { buildBarFromCreateInput } from '../../bar/factories/create-bar.factory';
import { buildEstablishmentFromCreateInput } from '../factories/create-establishment.factory';

export type CreateEstablishmentResult = {
  operationId: string;
  initialBarId: string;
};

export class CreateEstablishmentCommand implements ICommand {
  constructor(
    public readonly partnerId: string,
    public readonly name: string,
  ) {}
}

@CommandHandler(CreateEstablishmentCommand)
export class CreateEstablishmentHandler implements ICommandHandler<
  CreateEstablishmentCommand,
  CreateEstablishmentResult
> {
  constructor(
    private readonly partnerDirectory: PartnerDirectory,
    private readonly operations: OperationRepository,
    private readonly bars: BarRepository,
  ) {}

  @Transactional()
  async execute(
    command: CreateEstablishmentCommand,
  ): Promise<CreateEstablishmentResult> {
    const partnerId = this.toId(command.partnerId, 'partnerId');
    const operation = buildEstablishmentFromCreateInput(
      partnerId,
      command.name,
    );

    if (!(await this.partnerDirectory.exists(partnerId))) {
      throw new NotFoundException(`Partner ${command.partnerId} not found`);
    }
    if (
      await this.operations.existsByPartnerAndName(
        operation.partnerId,
        operation.name,
      )
    ) {
      throw new ConflictException(
        `Operation name ${operation.name.toJSON()} is already used by this Partner`,
      );
    }

    const initialBar = buildBarFromCreateInput(operation.id);
    await this.operations.save(operation);
    await this.bars.save(initialBar);

    return {
      operationId: operation.id.toJSON(),
      initialBarId: initialBar.id.toJSON(),
    };
  }

  private toId(value: string, field: string): Id {
    try {
      return new Id(value);
    } catch {
      throw new BadRequestException(`${field} is required`);
    }
  }
}
