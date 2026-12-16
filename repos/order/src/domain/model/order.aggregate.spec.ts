import { describe, it, expect } from 'bun:test';
import { OrderFailurePhase } from './order-failure-phase.enum';
import { OrderSagaStep } from './order-saga-step.enum';
import { OrderStatus } from './order-status.enum';
import {
  advanceOrderToStep,
  createTestOrder,
  expectDomainEventTypes,
} from '../../../test/fixtures/order.fixture';

const RK = {
  ORDER_CREATED: 'order.created',
  INVENTORY_RESERVATION_REQUESTED: 'order.inventory-reservation-requested',
  PAYMENT_REQUESTED: 'order.payment-requested',
  INVENTORY_CONFIRMATION_REQUESTED: 'order.inventory-confirmation-requested',
  INVENTORY_RELEASE_REQUESTED: 'order.inventory-release-requested',
  ORDER_COMPLETED: 'order.completed',
  ORDER_FAILED: 'order.failed',
} as const;

describe('Order aggregate — saga orquestrada', () => {
  describe('ORD-AGG-01 — happy path completo', () => {
    it('termina COMPLETED com sagaStep DONE e 5 eventos de transição', () => {
      const order = createTestOrder();
      order.pullDomainEvents();

      order.requestInventoryReservation();
      order.onInventoryReserved();
      order.onPaymentApproved();
      order.onInventoryConfirmed();

      const events = order.pullDomainEvents();

      expect(order.status).toBe(OrderStatus.COMPLETED);
      expect(order.sagaStep).toBe(OrderSagaStep.DONE);
      expectDomainEventTypes(events, [
        RK.INVENTORY_RESERVATION_REQUESTED,
        RK.PAYMENT_REQUESTED,
        RK.INVENTORY_CONFIRMATION_REQUESTED,
        RK.ORDER_COMPLETED,
      ]);
    });
  });

  describe('ORD-AGG-02 — falha na reserva', () => {
    it('marca FAILED com failurePhase INVENTORY e emite order.failed', () => {
      const order = createTestOrder();
      order.pullDomainEvents();

      order.requestInventoryReservation();
      order.onInventoryFailed('Inventory unavailable');

      const events = order.pullDomainEvents();

      expect(order.status).toBe(OrderStatus.FAILED);
      expect(order.failurePhase).toBe(OrderFailurePhase.INVENTORY);
      expect(order.failureReason).toBe('Inventory unavailable');
      expect(order.sagaStep).toBe(OrderSagaStep.DONE);
      expectDomainEventTypes(events, [
        RK.INVENTORY_RESERVATION_REQUESTED,
        RK.ORDER_FAILED,
      ]);
    });
  });

  describe('ORD-AGG-03 — compensação após falha de pagamento', () => {
    it('marca FAILED com failurePhase PAYMENT após release', () => {
      const order = createTestOrder();
      order.pullDomainEvents();

      order.requestInventoryReservation();
      order.onInventoryReserved();
      order.onPaymentFailed('Payment declined');
      order.onInventoryReleased();

      const events = order.pullDomainEvents();

      expect(order.status).toBe(OrderStatus.FAILED);
      expect(order.failurePhase).toBe(OrderFailurePhase.PAYMENT);
      expect(order.sagaStep).toBe(OrderSagaStep.DONE);
      expectDomainEventTypes(events, [
        RK.INVENTORY_RESERVATION_REQUESTED,
        RK.PAYMENT_REQUESTED,
        RK.INVENTORY_RELEASE_REQUESTED,
        RK.ORDER_FAILED,
      ]);
    });
  });

  describe('ORD-AGG-04 — onPaymentFailed emite release (ainda PROCESSING)', () => {
    it('avança para AWAITING_RELEASE sem order.failed terminal', () => {
      const order = createTestOrder();
      order.pullDomainEvents();
      advanceOrderToStep(order, OrderSagaStep.AWAITING_PAYMENT);

      order.onPaymentFailed('Payment declined');

      const events = order.pullDomainEvents();

      expect(order.status).toBe(OrderStatus.PROCESSING);
      expect(order.sagaStep).toBe(OrderSagaStep.AWAITING_RELEASE);
      expectDomainEventTypes(events, [RK.INVENTORY_RELEASE_REQUESTED]);
      expect(events.some((e) => e.eventType === RK.ORDER_FAILED)).toBe(false);
    });
  });

  describe('ORD-AGG-05 — redelivery onInventoryReserved', () => {
    it('ignora segunda chamada sem novo evento', () => {
      const order = createTestOrder();
      order.pullDomainEvents();
      advanceOrderToStep(order, OrderSagaStep.AWAITING_PAYMENT);

      order.onInventoryReserved();

      const events = order.pullDomainEvents();
      expect(events).toHaveLength(0);
      expect(order.sagaStep).toBe(OrderSagaStep.AWAITING_PAYMENT);
    });
  });

  describe('ORD-AGG-06 — redelivery onPaymentApproved', () => {
    it('ignora segunda chamada sem novo evento', () => {
      const order = createTestOrder();
      order.pullDomainEvents();
      advanceOrderToStep(order, OrderSagaStep.AWAITING_CONFIRM);

      order.onPaymentApproved();

      const events = order.pullDomainEvents();
      expect(events).toHaveLength(0);
      expect(order.sagaStep).toBe(OrderSagaStep.AWAITING_CONFIRM);
    });
  });

  describe('ORD-AGG-07 — guard evento fora de ordem', () => {
    it('onPaymentApproved em AWAITING_RESERVE é no-op', () => {
      const order = createTestOrder();
      order.pullDomainEvents();

      expect(order.sagaStep).toBe(OrderSagaStep.AWAITING_RESERVE);

      order.onPaymentApproved();

      const events = order.pullDomainEvents();
      expect(events).toHaveLength(0);
    });
  });

  describe('ORD-AGG-08 — guard onInventoryConfirmed antes do pagamento', () => {
    it('onInventoryConfirmed em AWAITING_PAYMENT é no-op', () => {
      const order = createTestOrder();
      order.pullDomainEvents();
      advanceOrderToStep(order, OrderSagaStep.AWAITING_PAYMENT);

      order.onInventoryConfirmed();

      const events = order.pullDomainEvents();
      expect(events).toHaveLength(0);
    });
  });

  describe('ORD-AGG-09 — terminal COMPLETED ignora eventos tardios', () => {
    it('onInventoryReserved após conclusão é no-op', () => {
      const order = createTestOrder();
      order.pullDomainEvents();
      advanceOrderToStep(order, OrderSagaStep.AWAITING_CONFIRM);
      order.onInventoryConfirmed();
      order.pullDomainEvents();

      order.onInventoryReserved();

      expect(order.pullDomainEvents()).toHaveLength(0);
    });

    it('onPaymentFailed após conclusão é no-op', () => {
      const order = createTestOrder();
      order.pullDomainEvents();
      advanceOrderToStep(order, OrderSagaStep.AWAITING_CONFIRM);
      order.onInventoryConfirmed();
      order.pullDomainEvents();

      order.onPaymentFailed('late');

      expect(order.pullDomainEvents()).toHaveLength(0);
    });
  });

  describe('ORD-AGG-10 — terminal FAILED ignora eventos tardios', () => {
    it('onPaymentApproved após falha de inventory é no-op', () => {
      const order = createTestOrder();
      order.pullDomainEvents();
      order.requestInventoryReservation();
      order.onInventoryFailed('no stock');
      order.pullDomainEvents();

      order.onPaymentApproved();

      expect(order.pullDomainEvents()).toHaveLength(0);
    });
  });

  describe('ORD-AGG-11 — create inicializa saga', () => {
    it('status PROCESSING, sagaStep AWAITING_RESERVE e order.created', () => {
      const order = createTestOrder();
      const events = order.pullDomainEvents();

      expect(order.status).toBe(OrderStatus.PROCESSING);
      expect(order.sagaStep).toBe(OrderSagaStep.AWAITING_RESERVE);
      expectDomainEventTypes(events, [RK.ORDER_CREATED]);
    });
  });

  describe('ORD-AGG-12 — requestInventoryReservation', () => {
    it('avança para AWAITING_INVENTORY_RESULT com payload de comando', () => {
      const order = createTestOrder();
      order.pullDomainEvents();

      order.requestInventoryReservation();

      const events = order.pullDomainEvents();

      expect(order.sagaStep).toBe(OrderSagaStep.AWAITING_INVENTORY_RESULT);
      expectDomainEventTypes(events, [RK.INVENTORY_RESERVATION_REQUESTED]);

      const payload = events[0].toPayload() as Record<string, unknown>;
      expect(payload).toMatchObject({
        orderId: order.id.toJSON(),
        installments: 1,
      });
      expect(payload.items).toBeDefined();
      expect(payload.totalInCents).toBe(order.totalInCents.value);
    });
  });
});
