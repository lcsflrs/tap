import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { ApplicationModule } from '../../application/application.module';
import { InfrastructureModule } from '../infrastructure.module';
import { PaymentPrismaModule } from '../prisma/prisma-kernel.module';
import {
  OutboxEventTimeline,
  OutboxEventTimelineResolver,
} from '@tap/kernel/infrastructure';
import { WalletGrpcController } from './wallet.grpc-controller';

@Module({
  imports: [
    PaymentPrismaModule,
    InfrastructureModule,
    CqrsModule,
    ApplicationModule,
  ],
  controllers: [WalletGrpcController],
  providers: [OutboxEventTimelineResolver, OutboxEventTimeline],
})
export class EntrypointModule {}
