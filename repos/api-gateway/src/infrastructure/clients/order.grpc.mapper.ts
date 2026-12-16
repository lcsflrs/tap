import type {
  CreateOrderRequest,
  CreatedOrderResponse,
  EventLogEntryProto,
  OrderResponse,
} from '@tap/contracts/order/v1';
import { EventLogEntry } from '../../application/event-log/dto/event-log-entry.model';
import { CreateOrderInput } from '../../application/order/dto/create-order.input';
import { CreatedOrder } from '../../application/order/dto/created-order.model';
import {
  OrderFailurePhase,
  OrderModel,
  OrderStatus,
} from '../../application/order/dto/order.model';

export function mapCreateOrderInputToProto(
  input: CreateOrderInput,
): CreateOrderRequest {
  return {
    customerId: input.customerId,
    shopId: input.shopId,
    installments: input.installments,
    idempotencyKey: input.idempotencyKey ?? undefined,
    items: input.items.map((item) => ({
      quantity: item.quantity,
      productPriceInCents: item.productPriceInCents,
      shopProduct: {
        id: item.shopProduct.id,
        name: item.shopProduct.name,
        shopId: item.shopProduct.shopId,
        priceInCents: item.shopProduct.priceInCents,
      },
    })),
  };
}

export function mapCreatedOrderFromProto(
  response: CreatedOrderResponse,
): CreatedOrder {
  return {
    id: response.id,
    status: response.status as OrderStatus,
    totalInCents: response.totalInCents,
    correlationId: response.correlationId,
  };
}

export function mapOrderFromProto(response: OrderResponse): OrderModel {
  return {
    id: response.id,
    status: response.status as OrderStatus,
    totalInCents: response.totalInCents,
    installments: response.installments,
    failureReason: response.failureReason ?? null,
    failurePhase: response.failurePhase
      ? (response.failurePhase as OrderFailurePhase)
      : null,
  };
}

export function mapEventLogEntryFromProto(
  entry: EventLogEntryProto,
): EventLogEntry {
  return {
    eventId: entry.eventId,
    eventType: entry.eventType,
    eventVersion: entry.eventVersion,
    producer: entry.producer,
    correlationId: entry.correlationId,
    causationId: entry.causationId ?? null,
    occurredAt: new Date(entry.occurredAt),
    payloadJson: entry.payloadJson,
    metadataJson: entry.metadataJson ?? null,
    orderId: entry.orderId ?? null,
  };
}
