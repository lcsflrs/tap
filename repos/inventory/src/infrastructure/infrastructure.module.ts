import { Module } from '@nestjs/common';
import {
  DomainEventStore,
  Outbox,
  ProcessedInboundEventRepository,
} from '@tap/kernel/domain';
import {
  DOMAIN_EVENT_DELEGATE,
  OutboxModule,
  PrismaDomainEventStore,
  PrismaOutbox,
  PrismaProcessedInboundEventRepository,
  RabbitmqModule,
} from '@tap/kernel/infrastructure';
import { InventoryReservationRepository } from 'src/domain/repositories/inventory-reservation.repository';
import { InventoryReservationPrismaRepository } from './repositories/inventory-reservation-prisma.repository';
import { InventoryPrismaModule } from './prisma/prisma-kernel.module';

@Module({
  imports: [InventoryPrismaModule, RabbitmqModule, OutboxModule],
  providers: [
    { provide: DOMAIN_EVENT_DELEGATE, useValue: 'inventoryDomainEvent' },
    InventoryReservationPrismaRepository,
    PrismaDomainEventStore,
    PrismaOutbox,
    PrismaProcessedInboundEventRepository,
    {
      provide: InventoryReservationRepository,
      useExisting: InventoryReservationPrismaRepository,
    },
    { provide: DomainEventStore, useExisting: PrismaDomainEventStore },
    { provide: Outbox, useExisting: PrismaOutbox },
    {
      provide: ProcessedInboundEventRepository,
      useExisting: PrismaProcessedInboundEventRepository,
    },
  ],
  exports: [
    InventoryPrismaModule,
    RabbitmqModule,
    InventoryReservationRepository,
    DomainEventStore,
    Outbox,
    ProcessedInboundEventRepository,
  ],
})
export class InfrastructureModule {}
