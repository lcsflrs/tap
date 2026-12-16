import { DomainEvent, Id } from '@tap/kernel/domain';
import { WorkerRole } from '../model/worker-role.enum';
import { OPERATION_WORKER_ACCESS_DEACTIVATED_ROUTING_KEY } from './routing-keys';
import { WorkerOperationalAccessDeactivatedPayload } from './worker-operational-access-deactivated.payload';

export class WorkerOperationalAccessDeactivatedEvent extends DomainEvent<WorkerOperationalAccessDeactivatedPayload> {
  static readonly EVENT_TYPE = OPERATION_WORKER_ACCESS_DEACTIVATED_ROUTING_KEY;
  static readonly EVENT_VERSION = 1;

  constructor(
    readonly operationId: Id,
    readonly workerId: Id,
    readonly authSubjectId: Id,
    readonly role: WorkerRole,
  ) {
    super();
  }

  get eventType(): string {
    return WorkerOperationalAccessDeactivatedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return WorkerOperationalAccessDeactivatedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Operation';
  }

  get aggregateId(): string {
    return this.operationId.toJSON();
  }

  toPayload(): WorkerOperationalAccessDeactivatedPayload {
    return {
      operationId: this.operationId.toJSON(),
      workerId: this.workerId.toJSON(),
      authSubjectId: this.authSubjectId.toJSON(),
      role: this.role,
      deactivatedAt: this.occurredAt.toISOString(),
    };
  }
}
