import { Entity, Id } from '@tap/kernel/domain';
import { OperationalAction } from './operational-action.enum';
import { WorkerAccessStatus } from './worker-access-status.enum';
import { WorkerRole } from './worker-role.enum';

export type WorkerSnapshot = {
  id: string;
  authSubjectId: string;
  role: WorkerRole;
  accessStatus: WorkerAccessStatus;
};

const ACTION_BY_ROLE: Record<WorkerRole, OperationalAction> = {
  [WorkerRole.READER]: OperationalAction.READ_FICHA,
  [WorkerRole.MOUNTER]: OperationalAction.FULFILL_POST_PAYMENT_DELIVERY,
  [WorkerRole.CASHIER]: OperationalAction.START_IN_PERSON_CONSUMPTION_SALE,
  [WorkerRole.MANAGER]: OperationalAction.MANAGE_OPERATION_AND_ROSTER,
  [WorkerRole.DOORMAN]: OperationalAction.ACCESS_DOOR_CHECK_IN,
};

export class Worker implements Entity {
  private constructor(
    readonly id: Id,
    private readonly _authSubjectId: Id,
    private _role: WorkerRole,
    private _accessStatus: WorkerAccessStatus,
  ) {}

  static create(id: Id, authSubjectId: Id, role: WorkerRole): Worker {
    Worker.assertId(id, 'Worker id');
    Worker.assertId(authSubjectId, 'Worker authSubjectId');
    Worker.assertRole(role);

    return new Worker(id, authSubjectId, role, WorkerAccessStatus.INACTIVE);
  }

  static fromJSON(json: WorkerSnapshot): Worker {
    Worker.assertRole(json.role);
    Worker.assertAccessStatus(json.accessStatus);

    return new Worker(
      new Id(json.id),
      new Id(json.authSubjectId),
      json.role,
      json.accessStatus,
    );
  }

  changeRole(role: WorkerRole): void {
    Worker.assertRole(role);
    this._role = role;
  }

  activate(): boolean {
    if (this._accessStatus === WorkerAccessStatus.ACTIVE) {
      return false;
    }

    this._accessStatus = WorkerAccessStatus.ACTIVE;
    return true;
  }

  deactivate(): boolean {
    if (this._accessStatus === WorkerAccessStatus.INACTIVE) {
      return false;
    }

    this._accessStatus = WorkerAccessStatus.INACTIVE;
    return true;
  }

  authorizes(action: OperationalAction): boolean {
    return (
      this._accessStatus === WorkerAccessStatus.ACTIVE &&
      ACTION_BY_ROLE[this._role] === action
    );
  }

  get authSubjectId(): Id {
    return this._authSubjectId;
  }

  get role(): WorkerRole {
    return this._role;
  }

  get accessStatus(): WorkerAccessStatus {
    return this._accessStatus;
  }

  toJSON(): WorkerSnapshot {
    return {
      id: this.id.toJSON(),
      authSubjectId: this._authSubjectId.toJSON(),
      role: this._role,
      accessStatus: this._accessStatus,
    };
  }

  private static assertId(id: Id, label: string): void {
    if (!(id instanceof Id)) {
      throw new Error(`${label} is required`);
    }
  }

  private static assertRole(role: WorkerRole): void {
    if (!Object.values(WorkerRole).includes(role)) {
      throw new Error(`Unsupported worker role: ${String(role)}`);
    }
  }

  private static assertAccessStatus(status: WorkerAccessStatus): void {
    if (!Object.values(WorkerAccessStatus).includes(status)) {
      throw new Error(`Unsupported worker access status: ${String(status)}`);
    }
  }
}
