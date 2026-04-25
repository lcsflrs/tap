import { Module } from '@nestjs/common';
import { OrderClient } from './order.client';

@Module({
  providers: [OrderClient],
  exports: [OrderClient],
})
export class ClientsModule {}
