import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { InfrastructureModule } from '../../infrastructure/infrastructure.module';
import { ProvisionPartnerHandler } from './commands/provision-partner.handler';
import { ProvisionPartnerSellerHandler } from './commands/provision-partner-seller.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [ProvisionPartnerHandler, ProvisionPartnerSellerHandler],
})
export class PartnerModule {}
