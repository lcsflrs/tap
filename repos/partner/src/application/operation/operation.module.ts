import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { InfrastructureModule } from '../../infrastructure/infrastructure.module';
import { CreateEstablishmentHandler } from './commands/create-establishment.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [CreateEstablishmentHandler],
})
export class OperationModule {}
