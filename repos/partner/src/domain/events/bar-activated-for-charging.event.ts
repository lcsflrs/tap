import { DomainEvent, Id } from '@tap/kernel/domain';
import { BarActivatedForChargingPayload } from './bar-activated-for-charging.payload';
import { BAR_ACTIVATED_FOR_CHARGING_ROUTING_KEY } from './routing-keys';

export class BarActivatedForChargingEvent extends DomainEvent<BarActivatedForChargingPayload> {
  static readonly EVENT_TYPE = BAR_ACTIVATED_FOR_CHARGING_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly barId: Id,
    readonly ownerOperationId: Id,
  ) {
    super();
  }

  get eventType(): string {
    return BarActivatedForChargingEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return BarActivatedForChargingEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Bar';
  }

  get aggregateId(): string {
    return this.barId.toJSON();
  }

  toPayload(): BarActivatedForChargingPayload {
    return {
      barId: this.barId.toJSON(),
      ownerOperationId: this.ownerOperationId.toJSON(),
      activatedAt: this.occurredAt.toISOString(),
    };
  }
}
