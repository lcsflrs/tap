import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { InfrastructureModule } from '../../infrastructure/infrastructure.module';
import { CreateBarHandler } from './commands/create-bar.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [CreateBarHandler],
})
export class BarModule {}
