import { TransactionHost } from '@nestjs-cls/transactional';

import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';

import { Injectable } from '@nestjs/common';

import { EnqueueOutboxInput, Outbox } from '../../domain/outbox/outbox';

import { KernelPrismaTransaction } from '../prisma/prisma-delegates';



@Injectable()

export class PrismaOutbox extends Outbox {

  private get txHost(): TransactionHost<TransactionalAdapterPrisma> {

    return TransactionHost.getInstance();

  }



  async enqueue(input: EnqueueOutboxInput): Promise<void> {

    const tx = this.txHost.tx as KernelPrismaTransaction;

    await tx.messageOutbox.create({

      data: {

        routingKey: input.routingKey,

        envelope: input.envelope,

        correlationId: input.correlationId,

        causationId: input.causationId ?? null,

        domainEvent: input.domainEventId

          ? { connect: { id: input.domainEventId } }

          : undefined,

      },

    });

  }

}

