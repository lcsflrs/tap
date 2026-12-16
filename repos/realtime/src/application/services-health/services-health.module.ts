import { Module } from '@nestjs/common';
import { HealthPollerService } from './health-poller.service';
import { ServicesHealthService } from './services-health.service';

@Module({
  providers: [ServicesHealthService, HealthPollerService],
  exports: [ServicesHealthService],
})
export class ServicesHealthModule {}
