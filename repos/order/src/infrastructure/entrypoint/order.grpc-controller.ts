import { Controller, UseFilters } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { GrpcMethod } from '@nestjs/microservices';
import type {
  CreateOrderRequest,
  CreatedOrderResponse,
  GetEventTimelineRequest,
  GetEventTimelineResponse,
  GetOrderByIdRequest,
  OrderResponse,
} from '@tap/contracts/order/v1';
import { EventTimelineQuery } from 'src/application/event-log/queries/event-timeline.handler';
import { CreateOrderCommand } from 'src/application/order/commands/create-order.handler';
import { OrderByIdQuery } from 'src/application/order/queries/order-by-id.handler';
import { GrpcExceptionFilter } from '../filters/grpc-exception.filter';
import {
  mapCreatedOrderToProto,
  mapEventTimelineToProto,
  mapOrderModelToProto,
  mapProtoToCreateOrderInput,
} from './order.grpc.mapper';

@Controller()
@UseFilters(GrpcExceptionFilter)
export class OrderGrpcController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @GrpcMethod('OrderService', 'CreateOrder')
  async createOrder(
    request: CreateOrderRequest,
  ): Promise<CreatedOrderResponse> {
    const input = mapProtoToCreateOrderInput(request);
    const result = await this.commandBus.execute(new CreateOrderCommand(input));
    return mapCreatedOrderToProto(result);
  }

  @GrpcMethod('OrderService', 'GetOrderById')
  async getOrderById(request: GetOrderByIdRequest): Promise<OrderResponse> {
    const order = await this.queryBus.execute(new OrderByIdQuery(request.id));
    return mapOrderModelToProto(order);
  }

  @GrpcMethod('OrderService', 'GetEventTimeline')
  async getEventTimeline(
    request: GetEventTimelineRequest,
  ): Promise<GetEventTimelineResponse> {
    const entries = await this.queryBus.execute(
      new EventTimelineQuery(request.correlationId),
    );
    return mapEventTimelineToProto(entries);
  }
}
