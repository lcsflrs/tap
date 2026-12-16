import { AggregateRoot } from '@tap/kernel/domain';
import { Cents } from '@tap/kernel/domain';
import { Id } from '@tap/kernel/domain';
import { ToJSON } from '@tap/kernel/domain';
import { DomainEvent } from '@tap/kernel/domain';
import { OrderCompletedEvent } from '../events/order-completed.event';
import { OrderCreatedEvent } from '../events/order-created.event';
import type { OrderCreatedItemPayload } from '../events/order-created.payload';
import { OrderFailedEvent } from '../events/order-failed.event';
import { OrderInventoryConfirmationRequestedEvent } from '../events/order-inventory-confirmation-requested.event';
import { OrderInventoryReleaseRequestedEvent } from '../events/order-inventory-release-requested.event';
import { OrderInventoryReservationRequestedEvent } from '../events/order-inventory-reservation-requested.event';
import { OrderPaymentRequestedEvent } from '../events/order-payment-requested.event';
import type { SagaCommandPayload } from '../events/saga-command.payload';
import { OrderFailurePhase } from './order-failure-phase.enum';
import { OrderItem } from './order-item.entity';
import { OrderSagaStep } from './order-saga-step.enum';
import { OrderStatus } from './order-status.enum';

export class Order extends AggregateRoot {
  /**
   * Versão persistida, usada no controle otimista de concorrência: o update
   * só grava se a linha ainda estiver nesta versão.
   */
  private _version = 0;

  constructor(
    id: Id,
    private readonly _customerId: Id,
    private readonly _shopId: Id,
    private readonly _items: OrderItem[],
    private readonly _totalInCents: Cents,
    private _status: OrderStatus,
    private readonly _installments: number,
    private _sagaStep: OrderSagaStep = OrderSagaStep.AWAITING_RESERVE,
    private _failureReason: string | null = null,
    private _failurePhase: OrderFailurePhase | null = null,
  ) {
    super(id);
  }

  static create(
    id: Id,
    customerId: Id,
    shopId: Id,
    items: OrderItem[],
    installments: number,
  ): Order {
    if (items.length === 0) {
      throw new Error('Order items cannot be empty');
    }

    if (installments <= 0 || installments > 3) {
      throw new Error('Installments must be between 1 and 3');
    }

    const totalInCents = items.reduce(
      (sum, item) => sum.add(item.totalPrice),
      Cents.create(0),
    );

    const order = new Order(
      id,
      customerId,
      shopId,
      items,
      totalInCents,
      OrderStatus.PROCESSING,
      installments,
      OrderSagaStep.AWAITING_RESERVE,
    );

    order.apply(
      new OrderCreatedEvent(
        id,
        customerId,
        shopId,
        items,
        totalInCents,
        installments,
        OrderStatus.PROCESSING,
      ),
    );

    return order;
  }

  static fromJSON(
    json: ToJSON<Order> & {
      sagaStep?: OrderSagaStep;
      failureReason?: string | null;
      failurePhase?: OrderFailurePhase | null;
      version?: number;
    },
  ): Order {
    const items = json.items.map((i) => OrderItem.fromJSON(i));

    const recalculatedTotal = items.reduce(
      (sum, item) => sum.add(item.totalPrice),
      Cents.create(0),
    );

    const order = new Order(
      new Id(json.id),
      new Id(json.customerId),
      new Id(json.shopId),
      items,
      recalculatedTotal,
      OrderStatus[json.status as keyof typeof OrderStatus],
      json.installments,
      json.sagaStep ?? OrderSagaStep.AWAITING_RESERVE,
      json.failureReason ?? null,
      json.failurePhase ?? null,
    );
    order._version = json.version ?? 0;
    return order;
  }

  get version(): number {
    return this._version;
  }

  /** Chamado pelo repositório depois de um update bem-sucedido. */
  markPersisted(version: number): void {
    this._version = version;
  }

  pullDomainEvents(): DomainEvent[] {
    const events = [...this.getUncommittedEvents()] as DomainEvent[];
    this.commit();
    return events;
  }

  get status(): OrderStatus {
    return this._status;
  }

  get totalInCents(): Cents {
    return this._totalInCents;
  }

  get sagaStep(): OrderSagaStep {
    return this._sagaStep;
  }

  get failureReason(): string | null {
    return this._failureReason;
  }

  get failurePhase(): OrderFailurePhase | null {
    return this._failurePhase;
  }

  requestInventoryReservation(): void {
    if (this.isTerminal()) return;
    if (this._sagaStep !== OrderSagaStep.AWAITING_RESERVE) return;

    this._sagaStep = OrderSagaStep.AWAITING_INVENTORY_RESULT;
    this.apply(
      new OrderInventoryReservationRequestedEvent(
        this.buildSagaCommandPayload(),
      ),
    );
  }

  onInventoryReserved(): void {
    if (this.isTerminal()) return;
    if (this._sagaStep !== OrderSagaStep.AWAITING_INVENTORY_RESULT) return;

    this._sagaStep = OrderSagaStep.AWAITING_PAYMENT;
    this.apply(new OrderPaymentRequestedEvent(this.buildSagaCommandPayload()));
  }

  onInventoryFailed(reason: string): void {
    if (this.isTerminal()) return;
    if (this._sagaStep !== OrderSagaStep.AWAITING_INVENTORY_RESULT) return;

    this.markFailed(reason, OrderFailurePhase.INVENTORY);
  }

  onPaymentApproved(): void {
    if (this.isTerminal()) return;
    if (this._sagaStep !== OrderSagaStep.AWAITING_PAYMENT) return;

    this._sagaStep = OrderSagaStep.AWAITING_CONFIRM;
    this.apply(
      new OrderInventoryConfirmationRequestedEvent(
        this.buildSagaCommandPayload(),
      ),
    );
  }

  onPaymentFailed(reason: string): void {
    if (this.isTerminal()) return;
    if (this._sagaStep !== OrderSagaStep.AWAITING_PAYMENT) return;

    this._failureReason = reason;
    this._sagaStep = OrderSagaStep.AWAITING_RELEASE;
    this.apply(
      new OrderInventoryReleaseRequestedEvent(this.buildSagaCommandPayload()),
    );
  }

  onInventoryConfirmed(): void {
    if (this.isTerminal()) return;
    if (this._sagaStep !== OrderSagaStep.AWAITING_CONFIRM) return;

    this._status = OrderStatus.COMPLETED;
    this._sagaStep = OrderSagaStep.DONE;
    this.apply(
      new OrderCompletedEvent({
        orderId: this.id.toJSON(),
        status: OrderStatus.COMPLETED,
        totalInCents: this._totalInCents.value,
        completedAt: new Date().toISOString(),
      }),
    );
  }

  onInventoryReleased(reason?: string): void {
    if (this.isTerminal()) return;
    if (this._sagaStep !== OrderSagaStep.AWAITING_RELEASE) return;

    const failureReason =
      this._failureReason ?? reason ?? 'Payment failed — inventory released';
    this.markFailed(failureReason, OrderFailurePhase.PAYMENT);
  }

  private isTerminal(): boolean {
    return (
      this._sagaStep === OrderSagaStep.DONE ||
      this._status === OrderStatus.COMPLETED ||
      this._status === OrderStatus.FAILED
    );
  }

  private markFailed(reason: string, phase: OrderFailurePhase): void {
    this._status = OrderStatus.FAILED;
    this._sagaStep = OrderSagaStep.DONE;
    this._failureReason = reason;
    this._failurePhase = phase;
    this.apply(
      new OrderFailedEvent({
        orderId: this.id.toJSON(),
        status: OrderStatus.FAILED,
        failureReason: reason,
        failurePhase: phase,
        totalInCents: this._totalInCents.value,
        failedAt: new Date().toISOString(),
      }),
    );
  }

  private buildSagaCommandPayload(): SagaCommandPayload {
    const shopIdNumber = Number.parseInt(this._shopId.toJSON(), 10);
    const customerIdNumber = Number.parseInt(this._customerId.toJSON(), 10);

    const items: OrderCreatedItemPayload[] = this._items.map((item) => {
      const json = item.toJSON();
      return {
        shopProduct: {
          id: json.productId,
          name: json.productName,
          shopId: shopIdNumber,
          priceInCents: json.unitPriceInCents,
        },
        quantity: json.quantity,
        productPriceInCents: json.unitPriceInCents,
      };
    });

    return {
      orderId: this.id.toJSON(),
      customerId: customerIdNumber,
      shopId: shopIdNumber,
      installments: this._installments,
      status: this._status,
      items,
      totalInCents: this._totalInCents.value,
      createdAt: new Date().toISOString(),
    };
  }

  toJSON() {
    return {
      id: this.id.toJSON(),
      customerId: this._customerId.toJSON(),
      shopId: this._shopId.toJSON(),
      items: this._items.map((i) => i.toJSON()),
      totalInCents: this._totalInCents.value,
      status: this._status,
      installments: this._installments,
      sagaStep: this._sagaStep,
      failureReason: this._failureReason,
      failurePhase: this._failurePhase,
    };
  }
}
