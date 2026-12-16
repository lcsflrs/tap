import { BadRequestException } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { randomUUID } from 'node:crypto';
import { Operation } from 'src/domain/model/operation.aggregate';
import { OperationName } from 'src/domain/model/operation-name';

export function buildEstablishmentFromCreateInput(
  partnerId: Id,
  name: string,
): Operation {
  try {
    return Operation.createEstablishment(
      new Id(randomUUID()),
      partnerId,
      OperationName.create(name),
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Invalid establishment';
    throw new BadRequestException(message);
  }
}
