import { AggregateRoot } from '../@shared/aggregate-root';
import { Cents } from '../@shared/cents';
import { Id } from '../@shared/id';
import { ToJSON } from '../@shared/to-json';
import { DomainEvent } from '../events/domain-event';
import { PaymentApprovedEvent } from '../events/payment-approved.event';
import { PaymentConfirmedEvent } from '../events/payment-confirmed.event';
import { PaymentFailedEvent } from '../events/payment-failed.event';
import { PaymentRefundedEvent } from '../events/payment-refunded.event';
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

  /**
   * Aprova um pagamento para um `Order` recém-criado.
   *
   * Regra de simulação: hoje todo pagamento é aprovado. Toda lógica futura de
   * antifraude / gateway externo entra aqui (e poderá emitir
   * `PaymentFailedEvent` em vez de `PaymentApprovedEvent`).
   */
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

  /** Marca o pagamento como falho e emite `PaymentFailedEvent`. */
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

  /**
   * Confirma o pagamento após reserva de estoque bem-sucedida.
   * Idempotente: se já está CONFIRMED, não faz nada.
   */
  confirm(): void {
    if (this._status === PaymentStatus.CONFIRMED) return;
    if (this._status !== PaymentStatus.APPROVED) {
      throw new Error(`Cannot confirm a payment with status ${this._status}`);
    }
    this._status = PaymentStatus.CONFIRMED;
    this.apply(new PaymentConfirmedEvent(this.id, this._orderId));
  }

  /**
   * Estorna o pagamento como compensação após falha de reserva de estoque.
   * Idempotente: se já está REFUNDED, não faz nada.
   */
  refund(reason: string): void {
    if (this._status === PaymentStatus.REFUNDED) return;
    if (this._status !== PaymentStatus.APPROVED) {
      throw new Error(`Cannot refund a payment with status ${this._status}`);
    }
    this._status = PaymentStatus.REFUNDED;
    this._failureReason = reason;
    this.apply(new PaymentRefundedEvent(this.id, this._orderId, reason));
  }

  /**
   * Retorna e limpa os eventos não comitados (padrão Nest CQRS).
   *
   * Mesma observação do `Order`: `getUncommittedEvents()` devolve a referência
   * ao array interno e `commit()` o esvazia, então copiamos antes.
   */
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
