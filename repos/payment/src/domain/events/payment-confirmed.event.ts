import { Id } from '../@shared/id';
import { DomainEvent } from './domain-event';
import { PaymentConfirmedPayload } from './payment-confirmed.payload';
import { PAYMENT_CONFIRMED_ROUTING_KEY } from './routing-keys';

/** Evento de domínio emitido quando um `Payment` é confirmado (capturado após reserva de estoque bem-sucedida). */
export class PaymentConfirmedEvent extends DomainEvent<PaymentConfirmedPayload> {
  static readonly EVENT_TYPE = PAYMENT_CONFIRMED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly paymentId: Id,
    readonly orderId: Id,
  ) {
    super();
  }

  get eventType(): string {
    return PaymentConfirmedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return PaymentConfirmedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Payment';
  }

  get aggregateId(): string {
    return this.paymentId.toJSON();
  }

  toPayload(): PaymentConfirmedPayload {
    return {
      paymentId: this.paymentId.toJSON(),
      orderId: this.orderId.toJSON(),
      confirmedAt: this.occurredAt.toISOString(),
    };
  }
}
