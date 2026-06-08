import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { ProcessedInboundEventRepository } from '../../domain/processed-inbound/processed-inbound-event.repository';

@Injectable()
export class PrismaProcessedInboundEventRepository extends ProcessedInboundEventRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async tryMarkProcessed(
    eventId: string,
    eventType: string,
  ): Promise<boolean> {
    try {
      await this.txHost.tx.processedInboundEvent.create({
        data: { eventId, eventType },
      });
      return true;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return false;
      }
      throw error;
    }
  }
}
