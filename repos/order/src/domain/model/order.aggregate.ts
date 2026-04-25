import { AggregateRoot } from '../@shared/aggregate-root';
import { Cents } from '../@shared/cents';
import { Id } from '../@shared/id';
import { ToJSON } from '../@shared/to-json';
import { DomainEvent } from '../events/domain-event';
import { OrderCreatedEvent } from '../events/order-created.event';
import { OrderItem } from './order-item.entity';
import { OrderStatus } from './order-status.enum';

export class Order extends AggregateRoot {
  constructor(
    id: Id,
    private readonly _customerId: Id,
    private readonly _shopId: Id,
    private readonly _items: OrderItem[],
    private readonly _totalInCents: Cents,
    private _status: OrderStatus,
    private readonly _installments: number,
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
      OrderStatus.PENDING,
      installments,
    );

    order.apply(
      new OrderCreatedEvent(
        id,
        customerId,
        shopId,
        items,
        totalInCents,
        installments,
        OrderStatus.PENDING,
      ),
    );

    return order;
  }

  static fromJSON(json: ToJSON<Order>): Order {
    const items = json.items.map((i) => OrderItem.fromJSON(i));

    const recalculatedTotal = items.reduce(
      (sum, item) => sum.add(item.totalPrice),
      Cents.create(0),
    );

    return new Order(
      new Id(json.id),
      new Id(json.customerId),
      new Id(json.shopId),
      items,
      recalculatedTotal,
      OrderStatus[json.status as keyof typeof OrderStatus],
      json.installments,
    );
  }

  /**
   * Retorna e limpa os eventos não comitados (padrão Nest CQRS).
   *
   * Importante: `getUncommittedEvents()` devolve a referência ao array interno;
   * `commit()` esvazia esse array. É preciso copiar antes do `commit`, senão o
   * retorno fica vazio.
   */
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

  toJSON() {
    return {
      id: this.id.toJSON(),
      customerId: this._customerId.toJSON(),
      shopId: this._shopId.toJSON(),
      items: this._items.map((i) => i.toJSON()),
      totalInCents: this._totalInCents.value,
      status: this._status,
      installments: this._installments,
    };
  }
}
