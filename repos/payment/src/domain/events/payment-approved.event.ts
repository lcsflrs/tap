import { Cents } from '../@shared/cents';
import { Id } from '../@shared/id';
import { DomainEvent } from './domain-event';
import { PaymentApprovedPayload } from './payment-approved.payload';
import { PAYMENT_APPROVED_ROUTING_KEY } from './routing-keys';

/** Evento de domínio emitido quando um `Payment` é aprovado. */
export class PaymentApprovedEvent extends DomainEvent<PaymentApprovedPayload> {
  static readonly EVENT_TYPE = PAYMENT_APPROVED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly paymentId: Id,
    readonly orderId: Id,
    readonly totalInCents: Cents,
    readonly installments: number,
  ) {
    super();
  }

  get eventType(): string {
    return PaymentApprovedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return PaymentApprovedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Payment';
  }

  get aggregateId(): string {
    return this.paymentId.toJSON();
  }

  toPayload(): PaymentApprovedPayload {
    return {
      paymentId: this.paymentId.toJSON(),
      orderId: this.orderId.toJSON(),
      totalInCents: this.totalInCents.value,
      installments: this.installments,
      approvedAt: this.occurredAt.toISOString(),
    };
  }
}
