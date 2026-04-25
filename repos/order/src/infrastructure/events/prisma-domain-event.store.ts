import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import {
  AppendDomainEventInput,
  DomainEventStore,
} from 'src/domain/events/domain-event.store';
import type { Prisma } from '../../../generated/prisma/client';

/**
 * Implementação Prisma do event store.
 *
 * Hoje ainda usa o model `OrderDomainEvent` (herdado do schema inicial com FK
 * para Order). Ao promover o stream para genérico no schema (ex.: model
 * `DomainEventLog` com apenas `aggregateType` + `aggregateId`), basta trocar
 * o delegate `orderDomainEvent` por `domainEventLog` aqui — o contrato
 * público (`DomainEventStore`) e o `DomainEventPublisher` não mudam.
 */
@Injectable()
export class PrismaDomainEventStore extends DomainEventStore {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma>,
  ) {
    super();
  }

  async append(input: AppendDomainEventInput): Promise<void> {
    await this.txHost.tx.orderDomainEvent.create({
      data: {
        id: input.eventId,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        aggregateVersion: input.aggregateVersion,
        eventType: input.eventType,
        eventVersion: input.eventVersion,
        payload: input.payload as Prisma.InputJsonValue,
        occurredAt: input.occurredAt,
      },
    });
  }

  async nextVersion(aggregateId: string): Promise<number> {
    const last = await this.txHost.tx.orderDomainEvent.findFirst({
      where: { aggregateId },
      orderBy: { aggregateVersion: 'desc' },
      select: { aggregateVersion: true },
    });
    return (last?.aggregateVersion ?? 0) + 1;
  }
}
