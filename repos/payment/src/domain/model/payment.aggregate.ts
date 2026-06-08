import { AggregateRoot } from '../@shared/aggregate-root';
import { Cents } from '../@shared/cents';
import { Id } from '../@shared/id';
import { ToJSON } from '../@shared/to-json';
import { DomainEvent } from '../events/domain-event';
import { PaymentApprovedEvent } from '../events/payment-approved.event';
import { PaymentFailedEvent } from '../events/payment-failed.event';
import { PaymentStatus } from './payment-status.enum';

export class Payment extends AggregateRoot {
  constructor(
    id: Id,
    private readonly _orderId: Id,
    private readonly _totalInCents: Cents,
    private readonly _installments: number,
    private _status: PaymentStatus,
    private _failureReason: string | null,
  ) {
    super(id);
  }

  static approveForOrder(
    id: Id,
    orderId: Id,
    totalInCents: Cents,
    installments: number,
  ): Payment {
    if (installments <= 0 || installments > 3) {
      throw new Error('Installments must be between 1 and 3');
    }

    const payment = new Payment(
      id,
      orderId,
      totalInCents,
      installments,
      PaymentStatus.APPROVED,
      null,
    );

    payment.apply(
      new PaymentApprovedEvent(id, orderId, totalInCents, installments),
    );

    return payment;
  }

  static failForOrder(
    id: Id,
    orderId: Id,
    totalInCents: Cents,
    installments: number,
    reason: string,
  ): Payment {
    const payment = new Payment(
      id,
      orderId,
      totalInCents,
      installments,
      PaymentStatus.FAILED,
      reason,
    );

    payment.apply(new PaymentFailedEvent(id, orderId, reason));

    return payment;
  }

  static fromJSON(json: ToJSON<Payment>): Payment {
    return new Payment(
      new Id(json.id),
      new Id(json.orderId),
      Cents.fromJSON(json.totalInCents),
      json.installments,
      PaymentStatus[json.status as keyof typeof PaymentStatus],
      json.failureReason,
    );
  }

  pullDomainEvents(): DomainEvent[] {
    const events = [...this.getUncommittedEvents()] as DomainEvent[];
    this.commit();
    return events;
  }

  get status(): PaymentStatus {
    return this._status;
  }

  get orderId(): Id {
    return this._orderId;
  }

  get totalInCents(): Cents {
    return this._totalInCents;
  }

  get installments(): number {
    return this._installments;
  }

  toJSON() {
    return {
      id: this.id.toJSON(),
      orderId: this._orderId.toJSON(),
      totalInCents: this._totalInCents.value,
      installments: this._installments,
      status: this._status,
      failureReason: this._failureReason,
    };
  }
}
