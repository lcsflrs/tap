import { Cents } from '@tap/kernel/domain';
import { Id } from '@tap/kernel/domain';
import { ToJSON } from '@tap/kernel/domain';
import { ValueObject } from '@tap/kernel/domain';

export class OrderItem implements ValueObject {
  constructor(
    private readonly _orderId: Id,
    private readonly _productId: Id,
    private readonly _productName: string,
    private readonly _quantity: number,
    private readonly _unitPrice: Cents,
  ) {}
  equals(other: this): boolean {
    return (
      this._orderId.equals(other._orderId) &&
      this._productId.equals(other._productId) &&
      this._quantity === other._quantity
    );
  }

  get totalPrice(): Cents {
    return new Cents(this._unitPrice.value * this._quantity);
  }

  static create(
    orderId: Id,
    productId: Id,
    productName: string,
    quantity: number,
    unitPriceInCents: Cents,
  ): OrderItem {
    return new OrderItem(
      orderId,
      productId,
      productName,
      quantity,
      unitPriceInCents,
    );
  }

  static fromJSON(json: ToJSON<OrderItem>): OrderItem {
    return new OrderItem(
      new Id(json.orderId),
      new Id(json.productId),
      json.productName,
      json.quantity,
      Cents.fromJSON(json.unitPriceInCents),
    );
  }

  toJSON() {
    return {
      orderId: this._orderId.toJSON(),
      productId: this._productId.toJSON(),
      productName: this._productName,
      quantity: this._quantity,
      unitPriceInCents: this._unitPrice.toJSON(),
    };
  }
}
