import { Module } from '@nestjs/common';
import {
  ClientsModule as NestClientsModule,
  Transport,
} from '@nestjs/microservices';
import { resolveOrderProtoPath } from '@tap/contracts/proto-path';

const ORDER_GRPC_URL = process.env.ORDER_GRPC_URL ?? 'localhost:50052';

@Module({
  imports: [
    NestClientsModule.register([
      {
        name: 'ORDER_GRPC',
        transport: Transport.GRPC,
        options: {
          package: 'tap.order.v1',
          protoPath: resolveOrderProtoPath(),
          url: ORDER_GRPC_URL,
          loader: { keepCase: false, enums: String },
        },
      },
    ]),
  ],
  exports: [NestClientsModule],
})
export class GrpcClientsModule {}
