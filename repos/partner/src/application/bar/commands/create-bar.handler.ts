import { Transactional } from '@nestjs-cls/transactional';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { OperationKind } from 'src/domain/model/operation-kind.enum';
import { BarRepository } from 'src/domain/repositories/bar.repository';
import { OperationRepository } from 'src/domain/repositories/operation.repository';
import { buildBarFromCreateInput } from '../factories/create-bar.factory';

export type CreateBarResult = {
  barId: string;
  ownerOperationId: string;
};

export class CreateBarCommand implements ICommand {
  constructor(public readonly ownerOperationId: string) {}
}

@CommandHandler(CreateBarCommand)
export class CreateBarHandler implements ICommandHandler<
  CreateBarCommand,
  CreateBarResult
> {
  constructor(
    private readonly operations: OperationRepository,
    private readonly bars: BarRepository,
  ) {}

  @Transactional()
  async execute(command: CreateBarCommand): Promise<CreateBarResult> {
    const ownerOperationId = this.toId(command.ownerOperationId);
    const owner = await this.operations.findById(ownerOperationId);
    if (!owner) {
      throw new NotFoundException(
        `Operation ${command.ownerOperationId} not found`,
      );
    }
    if (owner.kind !== OperationKind.ESTABLISHMENT) {
      throw new BadRequestException(
        'Bars can only be added to ESTABLISHMENT Operations in this slice',
      );
    }

    const bar = buildBarFromCreateInput(owner.id);
    await this.bars.save(bar);

    return {
      barId: bar.id.toJSON(),
      ownerOperationId: bar.ownerOperationId.toJSON(),
    };
  }

  private toId(value: string): Id {
    try {
      return new Id(value);
    } catch {
      throw new BadRequestException('ownerOperationId is required');
    }
  }
}
