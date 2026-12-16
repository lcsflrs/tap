import { TransactionHost } from '@nestjs-cls/transactional';

import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';

import { Injectable } from '@nestjs/common';

import { ProcessedInboundEventRepository } from '../../domain/processed-inbound/processed-inbound-event.repository';

import { KernelPrismaTransaction } from '../prisma/prisma-delegates';



@Injectable()

export class PrismaProcessedInboundEventRepository extends ProcessedInboundEventRepository {

  private get txHost(): TransactionHost<TransactionalAdapterPrisma> {

    return TransactionHost.getInstance();

  }



  async tryMarkProcessed(eventId: string, eventType: string): Promise<boolean> {

    try {

      const tx = this.txHost.tx as KernelPrismaTransaction;

      await tx.processedInboundEvent.create({

        data: { eventId, eventType },

      });

      return true;

    } catch (error) {

      if (

        typeof error === 'object' &&

        error !== null &&

        'code' in error &&

        (error as { code: string }).code === 'P2002'

      ) {

        return false;

      }

      throw error;

    }

  }

}

