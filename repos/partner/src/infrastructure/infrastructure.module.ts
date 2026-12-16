import { Module } from '@nestjs/common';
import { DomainEventStore, Outbox } from '@tap/kernel/domain';
import {
  DOMAIN_EVENT_DELEGATE,
  OutboxModule,
  PrismaDomainEventStore,
  PrismaOutbox,
  RabbitmqModule,
} from '@tap/kernel/infrastructure';
import { PartnerDirectory } from 'src/domain/repositories/partner-directory';
import { PartnerSellerDirectory } from 'src/domain/repositories/partner-seller-directory';
import { PartnerSellerRepository } from 'src/domain/repositories/partner-seller.repository';
import { BarRepository } from 'src/domain/repositories/bar.repository';
import { OperationRepository } from 'src/domain/repositories/operation.repository';
import { PartnerRepository } from 'src/domain/repositories/partner.repository';
import { PartnerPrismaModule } from './prisma/prisma-kernel.module';
import { BarPrismaRepository } from './repositories/bar-prisma.repository';
import { OperationPrismaRepository } from './repositories/operation-prisma.repository';
import { PartnerPrismaDirectory } from './repositories/partner-prisma.directory';
import { PartnerPrismaRepository } from './repositories/partner-prisma.repository';
import { PartnerSellerPrismaDirectory } from './repositories/partner-seller-prisma.directory';
import { PartnerSellerPrismaRepository } from './repositories/partner-seller-prisma.repository';

@Module({
  imports: [PartnerPrismaModule, RabbitmqModule, OutboxModule],
  providers: [
    { provide: DOMAIN_EVENT_DELEGATE, useValue: 'partnerDomainEvent' },
    OperationPrismaRepository,
    BarPrismaRepository,
    PartnerPrismaRepository,
    PartnerPrismaDirectory,
    PartnerSellerPrismaDirectory,
    PartnerSellerPrismaRepository,
    {
      provide: PartnerSellerDirectory,
      useExisting: PartnerSellerPrismaDirectory,
    },
    {
      provide: PartnerSellerRepository,
      useExisting: PartnerSellerPrismaRepository,
    },
    PrismaDomainEventStore,
    PrismaOutbox,
    { provide: OperationRepository, useExisting: OperationPrismaRepository },
    { provide: BarRepository, useExisting: BarPrismaRepository },
    { provide: PartnerRepository, useExisting: PartnerPrismaRepository },
    { provide: PartnerDirectory, useExisting: PartnerPrismaDirectory },
    { provide: DomainEventStore, useExisting: PrismaDomainEventStore },
    { provide: Outbox, useExisting: PrismaOutbox },
  ],
  exports: [
    PartnerPrismaModule,
    RabbitmqModule,
    OperationRepository,
    BarRepository,
    PartnerRepository,
    PartnerDirectory,
    PartnerSellerDirectory,
    PartnerSellerRepository,
    DomainEventStore,
    Outbox,
  ],
})
export class InfrastructureModule {}
