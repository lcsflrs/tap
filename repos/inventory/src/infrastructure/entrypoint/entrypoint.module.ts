import { Module } from '@nestjs/common';
import { InventoryPrismaModule } from '../prisma/prisma-kernel.module';
import {
  OutboxEventTimeline,
  OutboxEventTimelineResolver,
} from '@tap/kernel/infrastructure';

@Module({
  imports: [InventoryPrismaModule],
  providers: [OutboxEventTimelineResolver, OutboxEventTimeline],
})
export class EntrypointModule {}
