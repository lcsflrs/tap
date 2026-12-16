import { expect } from 'bun:test';
import { Cents, DomainEvent, Id } from '@tap/kernel/domain';
import { OrderItem } from '../../src/domain/model/order-item.entity';
import { OrderSagaStep } from '../../src/domain/model/order-saga-step.enum';
import { Order } from '../../src/domain/model/order.aggregate';

export const FIXTURE_ORDER_ID = 'order-id-1';
export const FIXTURE_CUSTOMER_ID = '1001';
export const FIXTURE_SHOP_ID = '2001';
export const FIXTURE_CORRELATION_ID = 'corr-1';

export function makeOrderItems(
  orderId: Id = new Id(FIXTURE_ORDER_ID),
): OrderItem[] {
  return [
    OrderItem.create(
      orderId,
      new Id('product-1'),
      'Produto Teste',
      2,
      Cents.create(1500),
    ),
  ];
}

export function makeCreateOrderParams(installments = 1) {
  const orderId = new Id(FIXTURE_ORDER_ID);
  return {
    orderId,
    customerId: new Id(FIXTURE_CUSTOMER_ID),
    shopId: new Id(FIXTURE_SHOP_ID),
    items: makeOrderItems(orderId),
    installments,
  };
}

export function createTestOrder(installments = 1): Order {
  const params = makeCreateOrderParams(installments);
  return Order.create(
    params.orderId,
    params.customerId,
    params.shopId,
    params.items,
    params.installments,
  );
}

/**
 * Avança o pedido até o passo indicado (via API da saga — F1.6).
 * Limpa eventos pendentes entre transições para isolar o próximo assert.
 */
export function advanceOrderToStep(order: Order, target: OrderSagaStep): void {
  const steps: Record<OrderSagaStep, () => void> = {
    [OrderSagaStep.AWAITING_RESERVE]: () => {},
    [OrderSagaStep.AWAITING_INVENTORY_RESULT]: () => {
      order.requestInventoryReservation();
      order.pullDomainEvents();
    },
    [OrderSagaStep.AWAITING_PAYMENT]: () => {
      advanceOrderToStep(order, OrderSagaStep.AWAITING_INVENTORY_RESULT);
      order.onInventoryReserved();
      order.pullDomainEvents();
    },
    [OrderSagaStep.AWAITING_CONFIRM]: () => {
      advanceOrderToStep(order, OrderSagaStep.AWAITING_PAYMENT);
      order.onPaymentApproved();
      order.pullDomainEvents();
    },
    [OrderSagaStep.AWAITING_RELEASE]: () => {
      advanceOrderToStep(order, OrderSagaStep.AWAITING_PAYMENT);
      order.onPaymentFailed('Payment declined');
      order.pullDomainEvents();
    },
    [OrderSagaStep.DONE]: () => {
      throw new Error(
        'Use transição terminal explícita (onInventoryFailed, onInventoryConfirmed, onInventoryReleased)',
      );
    },
  };

  steps[target]();
}

export function expectDomainEventTypes(
  events: DomainEvent[],
  types: string[],
): void {
  expect(events.map((event) => event.eventType)).toEqual(types);
}
