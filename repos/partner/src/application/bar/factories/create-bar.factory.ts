import { BadRequestException } from '@nestjs/common';
import { Id } from '@tap/kernel/domain';
import { randomUUID } from 'node:crypto';
import { Bar } from 'src/domain/model/bar.aggregate';

export function buildBarFromCreateInput(ownerOperationId: Id): Bar {
  try {
    return Bar.create(new Id(randomUUID()), ownerOperationId);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid Bar';
    throw new BadRequestException(message);
  }
}
