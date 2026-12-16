import { status } from '@grpc/grpc-js';
import {
  BadGatewayException,
  ConflictException,
  GatewayTimeoutException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ClientGrpc } from '@nestjs/microservices';
import type { OrderServiceClient } from '@tap/contracts/order/v1';
import { firstValueFrom, timeout } from 'rxjs';
import { EventLogEntry } from '../../application/event-log/dto/event-log-entry.model';
import { CreateOrderInput } from '../../application/order/dto/create-order.input';
import { CreatedOrder } from '../../application/order/dto/created-order.model';
import { OrderModel } from '../../application/order/dto/order.model';
import {
  mapCreateOrderInputToProto,
  mapCreatedOrderFromProto,
  mapEventLogEntryFromProto,
  mapOrderFromProto,
} from './order.grpc.mapper';

const RPC_TIMEOUT_MS = 5_000;

@Injectable()
export class OrderClient implements OnModuleInit {
  private readonly logger = new Logger(OrderClient.name);
  private orderService!: OrderServiceClient;

  constructor(@Inject('ORDER_GRPC') private readonly client: ClientGrpc) {}

  onModuleInit(): void {
    this.orderService =
      this.client.getService<OrderServiceClient>('OrderService');
  }

  async createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
    try {
      const response = await firstValueFrom(
        this.orderService
          .createOrder(mapCreateOrderInputToProto(input))
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      return mapCreatedOrderFromProto(response);
    } catch (err) {
      throw this.translate(err, 'createOrder');
    }
  }

  async orderById(id: string): Promise<OrderModel> {
    try {
      const response = await firstValueFrom(
        this.orderService.getOrderById({ id }).pipe(timeout(RPC_TIMEOUT_MS)),
      );
      return mapOrderFromProto(response);
    } catch (err) {
      throw this.translate(err, 'orderById');
    }
  }

  async eventTimeline(correlationId: string): Promise<EventLogEntry[]> {
    try {
      const response = await firstValueFrom(
        this.orderService
          .getEventTimeline({ correlationId })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      return (response.entries ?? []).map(mapEventLogEntryFromProto);
    } catch (err) {
      throw this.translate(err, 'eventTimeline');
    }
  }

  private translate(err: unknown, op: string): Error {
    const grpcError = this.asGrpcError(err);
    if (grpcError) {
      const { code, message } = grpcError;
      this.logger.warn(
        `order.${op} → upstream gRPC error [${code}]: ${message}`,
      );

      if (code === status.UNAVAILABLE) {
        return new ServiceUnavailableException('order service unavailable');
      }
      if (code === status.DEADLINE_EXCEEDED) {
        return new GatewayTimeoutException('order service timed out');
      }
      if (code === status.ALREADY_EXISTS) {
        return new ConflictException(message);
      }
      if (
        code === status.INVALID_ARGUMENT ||
        code === status.NOT_FOUND ||
        code === status.FAILED_PRECONDITION
      ) {
        return new BadGatewayException(message);
      }
      return new InternalServerErrorException(
        `order.${op} failed unexpectedly`,
      );
    }

    if (err instanceof Error) {
      this.logger.error(
        `order.${op} → unexpected error: ${err.message}`,
        err.stack,
      );
    } else {
      this.logger.error(`order.${op} → unknown throwable: ${String(err)}`);
    }
    return new InternalServerErrorException(`order.${op} failed unexpectedly`);
  }

  private asGrpcError(err: unknown): { code: status; message: string } | null {
    if (typeof err !== 'object' || err === null) {
      return null;
    }
    const candidate = err as {
      code?: number;
      message?: string;
      details?: string;
    };
    if (typeof candidate.code !== 'number') {
      return null;
    }
    const message =
      candidate.message ?? candidate.details ?? 'Unknown gRPC error';
    return { code: candidate.code, message };
  }
}
