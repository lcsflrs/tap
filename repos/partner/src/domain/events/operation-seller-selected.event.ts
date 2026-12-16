import { DomainEvent, Id } from '@tap/kernel/domain';
import { OperationSellerSelectedPayload } from './operation-seller-selected.payload';
import { OPERATION_SELLER_SELECTED_ROUTING_KEY } from './routing-keys';

export class OperationSellerSelectedEvent extends DomainEvent<OperationSellerSelectedPayload> {
  static readonly EVENT_TYPE = OPERATION_SELLER_SELECTED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly operationId: Id,
    readonly partnerId: Id,
    readonly sellerId: Id,
  ) {
    super();
  }

  get eventType(): string {
    return OperationSellerSelectedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return OperationSellerSelectedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Operation';
  }

  get aggregateId(): string {
    return this.operationId.toJSON();
  }

  toPayload(): OperationSellerSelectedPayload {
    return {
      operationId: this.operationId.toJSON(),
      partnerId: this.partnerId.toJSON(),
      sellerId: this.sellerId.toJSON(),
      selectedAt: this.occurredAt.toISOString(),
    };
  }
}
