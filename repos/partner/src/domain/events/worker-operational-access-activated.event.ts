import { DomainEvent, Id } from '@tap/kernel/domain';
import { WorkerRole } from '../model/worker-role.enum';
import { OPERATION_WORKER_ACCESS_ACTIVATED_ROUTING_KEY } from './routing-keys';
import { WorkerOperationalAccessActivatedPayload } from './worker-operational-access-activated.payload';

export class WorkerOperationalAccessActivatedEvent extends DomainEvent<WorkerOperationalAccessActivatedPayload> {
  static readonly EVENT_TYPE = OPERATION_WORKER_ACCESS_ACTIVATED_ROUTING_KEY;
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
    return WorkerOperationalAccessActivatedEvent.EVENT_TYPE;
  }

  get eventVersion(): number {
    return WorkerOperationalAccessActivatedEvent.EVENT_VERSION;
  }

  get aggregateType(): string {
    return 'Operation';
  }

  get aggregateId(): string {
    return this.operationId.toJSON();
  }

  toPayload(): WorkerOperationalAccessActivatedPayload {
    return {
      operationId: this.operationId.toJSON(),
      workerId: this.workerId.toJSON(),
      authSubjectId: this.authSubjectId.toJSON(),
      role: this.role,
      activatedAt: this.occurredAt.toISOString(),
    };
  }
}
