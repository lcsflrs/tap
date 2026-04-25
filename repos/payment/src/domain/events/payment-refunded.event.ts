import { Id } from '../@shared/id';
import { DomainEvent } from './domain-event';
import { PaymentRefundedPayload } from './payment-refunded.payload';
import { PAYMENT_REFUNDED_ROUTING_KEY } from './routing-keys';

/** Evento de domínio emitido quando um `Payment` é estornado (compensação após falha de reserva de estoque). */
export class PaymentRefundedEvent extends DomainEvent<PaymentRefundedPayload> {
  static readonly EVENT_TYPE = PAYMENT_REFUNDED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly paymentId: Id,
    readonly orderId: Id,
    readonly reason: string,
  ) {
    super();
  }

  get eventType(): string {
    return PaymentRefundedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return PaymentRefundedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Payment';
  }

  get aggregateId(): string {
    return this.paymentId.toJSON();
  }

  toPayload(): PaymentRefundedPayload {
    return {
      paymentId: this.paymentId.toJSON(),
      orderId: this.orderId.toJSON(),
      reason: this.reason,
      refundedAt: this.occurredAt.toISOString(),
    };
  }
}
