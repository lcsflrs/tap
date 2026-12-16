import { Module } from '@nestjs/common';
import { InventoryPrismaModule } from '../prisma/prisma-kernel.module';
import { EventTimelineResolver } from './event-timeline.resolver';

@Module({
  imports: [InventoryPrismaModule],
  providers: [EventTimelineResolver],
})
export class EntrypointModule {}
