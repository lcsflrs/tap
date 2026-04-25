import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EventTimelineResolver } from './event-timeline.resolver';

@Module({
  imports: [PrismaModule],
  providers: [EventTimelineResolver],
})
export class EntrypointModule {}
