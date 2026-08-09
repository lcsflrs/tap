import { Module } from '@nestjs/common';
import { PaymentPrismaModule } from '../prisma/prisma-kernel.module';
import { EventTimelineResolver } from './event-timeline.resolver';

@Module({
  imports: [PaymentPrismaModule],
  providers: [EventTimelineResolver],
})
export class EntrypointModule {}
