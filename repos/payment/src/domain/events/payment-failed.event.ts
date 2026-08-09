import { Id } from '@tap/kernel/domain';
import { DomainEvent } from '@tap/kernel/domain';
import { PaymentFailedPayload } from './payment-failed.payload';
import { PAYMENT_FAILED_ROUTING_KEY } from './routing-keys';

/** Evento de domínio emitido quando um `Payment` falha. */
export class PaymentFailedEvent extends DomainEvent<PaymentFailedPayload> {
  static readonly EVENT_TYPE = PAYMENT_FAILED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly paymentId: Id,
    readonly orderId: Id,
    readonly reason: string,
  ) {
    super();
  }

  get eventType(): string {
    return PaymentFailedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return PaymentFailedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Payment';
  }

  get aggregateId(): string {
    return this.paymentId.toJSON();
  }

  toPayload(): PaymentFailedPayload {
    return {
      paymentId: this.paymentId.toJSON(),
      orderId: this.orderId.toJSON(),
      reason: this.reason,
      failedAt: this.occurredAt.toISOString(),
    };
  }
}
