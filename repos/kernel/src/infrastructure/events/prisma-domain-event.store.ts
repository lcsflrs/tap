import { TransactionHost } from '@nestjs-cls/transactional';

import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';

import { Inject, Injectable } from '@nestjs/common';

import {

  AppendDomainEventInput,

  DomainEventStore,

} from '../../domain/events/domain-event.store';

import { DomainEventDelegate, KernelPrismaTransaction } from '../prisma/prisma-delegates';

import { DOMAIN_EVENT_DELEGATE } from '../prisma/prisma.tokens';

import type { DomainEventDelegateName } from '../prisma/prisma.tokens';



@Injectable()

export class PrismaDomainEventStore extends DomainEventStore {

  constructor(

    @Inject(DOMAIN_EVENT_DELEGATE)

    private readonly delegateName: DomainEventDelegateName,

  ) {

    super();

  }



  private get txHost(): TransactionHost<TransactionalAdapterPrisma> {

    return TransactionHost.getInstance();

  }



  private get delegate(): DomainEventDelegate {

    const tx = this.txHost.tx as KernelPrismaTransaction;

    return tx[this.delegateName] as DomainEventDelegate;

  }



  async append(input: AppendDomainEventInput): Promise<void> {

    await this.delegate.create({

      data: {

        id: input.eventId,

        aggregateType: input.aggregateType,

        aggregateId: input.aggregateId,

        aggregateVersion: input.aggregateVersion,

        eventType: input.eventType,

        eventVersion: input.eventVersion,

        payload: input.payload,

        occurredAt: input.occurredAt,

      },

    });

  }



  async nextVersion(
    aggregateType: string,
    aggregateId: string,
  ): Promise<number> {

    const last = await this.delegate.findFirst({

      where: { aggregateType, aggregateId },

      orderBy: { aggregateVersion: 'desc' },

      select: { aggregateVersion: true },

    });

    return (last?.aggregateVersion ?? 0) + 1;

  }

}

