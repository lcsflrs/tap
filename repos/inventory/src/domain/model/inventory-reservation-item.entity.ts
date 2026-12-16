import { Id } from '@tap/kernel/domain';
import { ToJSON } from '@tap/kernel/domain';
import { ValueObject } from '@tap/kernel/domain';

export class InventoryReservationItem implements ValueObject {
  constructor(
    private readonly _reservationId: Id,
    private readonly _productId: Id,
    private readonly _productName: string,
    private readonly _quantity: number,
  ) {}

  equals(other: this): boolean {
    return (
      this._reservationId.equals(other._reservationId) &&
      this._productId.equals(other._productId) &&
      this._quantity === other._quantity
    );
  }

  validate(): void {
    if (this._quantity <= 0) {
      throw new Error('Item quantity must be > 0');
    }
  }

  static create(
    reservationId: Id,
    productId: Id,
    productName: string,
    quantity: number,
  ): InventoryReservationItem {
    if (quantity <= 0) {
      throw new Error('Item quantity must be > 0');
    }
    const item = new InventoryReservationItem(
      reservationId,
      productId,
      productName,
      quantity,
    );

    item.validate();
    return item;
  }

  static fromJSON(
    json: ToJSON<InventoryReservationItem>,
  ): InventoryReservationItem {
    return new InventoryReservationItem(
      new Id(json.reservationId),
      new Id(json.productId),
      json.productName,
      json.quantity,
    );
  }

  toJSON() {
    return {
      reservationId: this._reservationId.toJSON(),
      productId: this._productId.toJSON(),
      productName: this._productName,
      quantity: this._quantity,
    };
  }
}
