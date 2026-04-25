import {
  BadGatewayException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ClientError, GraphQLClient, gql } from 'graphql-request';
import { EventLogEntry } from '../../application/event-log/dto/event-log-entry.model';
import { CreateOrderInput } from '../../application/order/dto/create-order.input';
import {
  CreatedOrder,
  OrderStatus,
} from '../../application/order/dto/created-order.model';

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
      this.logger.warn(`order.${op} falhou: ${message}`);
      return new BadGatewayException(message);
    }
    const message = err instanceof Error ? err.message : String(err);
    this.logger.error(`order.${op} erro inesperado: ${message}`);
    return new InternalServerErrorException(
      `Falha ao chamar serviço order (${op})`,
    );
  }
}
