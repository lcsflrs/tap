import { AggregateRoot, DomainEvent, Id, ToJSON } from '@tap/kernel/domain';
import { BarActivatedForChargingEvent } from '../events/bar-activated-for-charging.event';
import { ChargeActivationStatus } from './charge-activation-status.enum';

export type BarSnapshot = {
  id: string;
  ownerOperationId: string;
  chargeActivationStatus: ChargeActivationStatus;
};

export class Bar extends AggregateRoot {
  private constructor(
    id: Id,
    private readonly _ownerOperationId: Id,
    private _chargeActivationStatus: ChargeActivationStatus,
  ) {
    super(id);
  }

  static create(id: Id, ownerOperationId: Id): Bar {
    Bar.assertId(id, 'Bar id');
    Bar.assertId(ownerOperationId, 'Bar ownerOperationId');

    return new Bar(
      id,
      ownerOperationId,
      ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
    );
  }

  static fromJSON(json: ToJSON<Bar> | BarSnapshot): Bar {
    Bar.assertChargeActivationStatus(json.chargeActivationStatus);

    return new Bar(
      new Id(json.id),
      new Id(json.ownerOperationId),
      json.chargeActivationStatus,
    );
  }

  activateForCharging(ownerSellerIsResolvable: boolean): void {
    if (
      this._chargeActivationStatus ===
      ChargeActivationStatus.ACTIVATED_FOR_CHARGING
    ) {
      return;
    }
    if (ownerSellerIsResolvable !== true) {
      throw new Error(
        'Bar charging activation requires a resolvable owner Operation seller',
      );
    }

    this._chargeActivationStatus =
      ChargeActivationStatus.ACTIVATED_FOR_CHARGING;
    this.apply(
      new BarActivatedForChargingEvent(this.id, this._ownerOperationId),
    );
  }

  pullDomainEvents(): DomainEvent[] {
    const events = [...this.getUncommittedEvents()] as DomainEvent[];
    this.commit();
    return events;
  }

  get ownerOperationId(): Id {
    return this._ownerOperationId;
  }

  get chargeActivationStatus(): ChargeActivationStatus {
    return this._chargeActivationStatus;
  }

  toJSON(): BarSnapshot {
    return {
      id: this.id.toJSON(),
      ownerOperationId: this._ownerOperationId.toJSON(),
      chargeActivationStatus: this._chargeActivationStatus,
    };
  }

  private static assertId(id: Id, label: string): void {
    if (!(id instanceof Id)) {
      throw new Error(`${label} is required`);
    }
  }

  private static assertChargeActivationStatus(
    status: ChargeActivationStatus,
  ): void {
    if (!Object.values(ChargeActivationStatus).includes(status)) {
      throw new Error(
        `Unsupported charge activation status: ${String(status)}`,
      );
    }
  }
}
