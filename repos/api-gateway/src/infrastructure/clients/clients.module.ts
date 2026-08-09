import { Module } from '@nestjs/common';
import { GrpcClientsModule } from '../grpc/grpc-clients.module';
import { OrderClient } from './order.client';

@Module({
  imports: [GrpcClientsModule],
  providers: [OrderClient],
  exports: [OrderClient],
})
export class ClientsModule {}
