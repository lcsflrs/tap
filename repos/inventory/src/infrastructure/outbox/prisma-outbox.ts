import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { EnqueueOutboxInput, Outbox } from 'src/domain/outbox/outbox';
import type { Prisma } from '../../../generated/prisma/client';

@Injectable()
export class PrismaOutbox extends Outbox {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async enqueue(input: EnqueueOutboxInput): Promise<void> {
    await this.txHost.tx.messageOutbox.create({
      data: {
        routingKey: input.routingKey,
        envelope: input.envelope as Prisma.InputJsonValue,
        correlationId: input.correlationId,
        causationId: input.causationId ?? null,
        domainEvent: input.domainEventId
          ? { connect: { id: input.domainEventId } }
          : undefined,
      },
    });
  }
}
