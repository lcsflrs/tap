import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ClientError, GraphQLClient, gql } from 'graphql-request';
import { EventLogEntry } from '../../application/event-log/dto/event-log-entry.model';
import { CreateOrderInput } from '../../application/order/dto/create-order.input';
import { CreatedOrder } from '../../application/order/dto/created-order.model';
import { OrderModel, OrderStatus } from '../../application/order/dto/order.model';

const CREATE_ORDER_MUTATION = gql`
  mutation CreateOrder($input: CreateOrderInput!) {
    createOrder(input: $input) {
      id
      status
      totalInCents
      correlationId
    }
  }
`;

const ORDER_BY_ID_QUERY = gql`
  query OrderById($id: String!) {
    orderById(id: $id) {
      id
      status
      totalInCents
      installments
      failureReason
      failurePhase
    }
  }
`;

const EVENT_TIMELINE_QUERY = gql`
  query EventTimeline($correlationId: String!) {
    eventTimeline(correlationId: $correlationId) {
      eventId
      eventType
      eventVersion
      producer
      correlationId
      causationId
      occurredAt
      payloadJson
      metadataJson
      orderId
    }
  }
`;

type CreateOrderResponse = {
  createOrder: {
    id: string;
    status: OrderStatus;
    totalInCents: number;
    correlationId: string;
  };
};

type OrderByIdResponse = {
  orderById: OrderModel;
};

type EventTimelineResponse = {
  eventTimeline: Array<
    Omit<EventLogEntry, 'occurredAt'> & { occurredAt: string }
  >;
};

@Injectable()
export class OrderClient {
  private readonly logger = new Logger(OrderClient.name);
  private readonly client: GraphQLClient;

  constructor() {
    const url = process.env.ORDER_GRAPHQL_URL;
    if (!url) {
      throw new InternalServerErrorException(
        'ORDER_GRAPHQL_URL não definido no ambiente do api-gateway',
      );
    }
    this.client = new GraphQLClient(url, {
      headers: { 'content-type': 'application/json' },
    });
  }

  async createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
    try {
      const { createOrder } = await this.client.request<CreateOrderResponse>(
        CREATE_ORDER_MUTATION,
        { input },
      );
      return createOrder;
    } catch (err) {
      throw this.translate(err, 'createOrder');
    }
  }

  async orderById(id: string): Promise<OrderModel> {
    try {
      const { orderById } = await this.client.request<OrderByIdResponse>(
        ORDER_BY_ID_QUERY,
        { id },
      );
      return orderById;
    } catch (err) {
      throw this.translate(err, 'orderById');
    }
  }

  async eventTimeline(correlationId: string): Promise<EventLogEntry[]> {
    try {
      const { eventTimeline } =
        await this.client.request<EventTimelineResponse>(EVENT_TIMELINE_QUERY, {
          correlationId,
        });
      return eventTimeline.map((entry) => ({
        ...entry,
        occurredAt: new Date(entry.occurredAt),
      }));
    } catch (err) {
      throw this.translate(err, 'eventTimeline');
    }
  }

  private translate(err: unknown, op: string): Error {
    if (err instanceof ClientError) {
      const upstream = err.response?.errors?.[0];
      const message = upstream?.message ?? err.message;
      this.logger.warn(`order.${op} → upstream GraphQL error: ${message}`);
      return new BadGatewayException(message);
    }

    if (err instanceof Error) {
      const cause = (err as Error & { cause?: unknown }).cause;
      const causeCode = this.extractErrorCode(cause);

      if (causeCode === 'ECONNREFUSED') {
        this.logger.error(
          `order.${op} → order service unreachable (ECONNREFUSED). Is it running?`,
          err.stack,
        );
        return new ServiceUnavailableException('order service unavailable');
      }

      if (
        causeCode === 'ETIMEDOUT' ||
        causeCode === 'UND_ERR_CONNECT_TIMEOUT'
      ) {
        this.logger.error(
          `order.${op} → order service timed out (${causeCode})`,
          err.stack,
        );
        return new GatewayTimeoutException('order service timed out');
      }

      const causeMsg =
        cause instanceof Error
          ? cause.message
          : cause != null
            ? String(cause)
            : undefined;
      this.logger.error(
        `order.${op} → unexpected error: ${err.message}${causeMsg ? ` | cause: ${causeMsg}` : ''}`,
        err.stack,
      );
      return new InternalServerErrorException(
        `order.${op} failed unexpectedly`,
      );
    }

    this.logger.error(`order.${op} → unknown throwable: ${String(err)}`);
    return new InternalServerErrorException(`order.${op} failed unexpectedly`);
  }

  private extractErrorCode(cause: unknown): string | undefined {
    if (cause instanceof Error) {
      return (cause as NodeJS.ErrnoException).code;
    }
    return undefined;
  }
}
