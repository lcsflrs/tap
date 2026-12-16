import { AggregateRoot, DomainEvent, Id, ToJSON } from '@tap/kernel/domain';
import { OperationSellerSelectedEvent } from '../events/operation-seller-selected.event';
import { WorkerOperationalAccessActivatedEvent } from '../events/worker-operational-access-activated.event';
import { WorkerOperationalAccessDeactivatedEvent } from '../events/worker-operational-access-deactivated.event';
import { OperationalAction } from './operational-action.enum';
import { OperationKind } from './operation-kind.enum';
import { OperationName } from './operation-name';
import { WorkerRole } from './worker-role.enum';
import { Worker, WorkerSnapshot } from './worker.entity';

export type OperationSnapshot = {
  id: string;
  partnerId: string;
  name: string;
  kind: OperationKind;
  sellerId: string | null;
  workers: WorkerSnapshot[];
};

export class Operation extends AggregateRoot {
  private constructor(
    id: Id,
    private readonly _partnerId: Id,
    private readonly _name: OperationName,
    private readonly _kind: OperationKind,
    private _sellerId: Id | null,
    private readonly _workers: Worker[],
  ) {
    super(id);
  }

  static createEstablishment(
    id: Id,
    partnerId: Id,
    name: OperationName,
  ): Operation {
    Operation.assertId(id, 'Operation id');
    Operation.assertId(partnerId, 'Operation partnerId');
    Operation.assertName(name);

    return new Operation(
      id,
      partnerId,
      name,
      OperationKind.ESTABLISHMENT,
      null,
      [],
    );
  }

  static fromJSON(json: ToJSON<Operation> | OperationSnapshot): Operation {
    Operation.assertKind(json.kind);

    const workers = json.workers.map((worker) => Worker.fromJSON(worker));
    Operation.assertUniqueWorkerIds(workers);

    return new Operation(
      new Id(json.id),
      new Id(json.partnerId),
      OperationName.fromJSON(json.name),
      json.kind,
      json.sellerId ? new Id(json.sellerId) : null,
      workers,
    );
  }

  selectInitialSeller(sellerId: Id): void {
    Operation.assertId(sellerId, 'Seller id');

    if (this._sellerId?.equals(sellerId)) {
      return;
    }
    if (this._sellerId) {
      throw new Error('Operation already has a different seller selected');
    }

    this._sellerId = sellerId;
    this.apply(
      new OperationSellerSelectedEvent(this.id, this._partnerId, sellerId),
    );
  }

  addWorker(workerId: Id, authSubjectId: Id, role: WorkerRole): void {
    if (this.findWorker(workerId)) {
      throw new Error(`Worker ${workerId.toJSON()} is already in the roster`);
    }

    this._workers.push(Worker.create(workerId, authSubjectId, role));
  }

  changeWorkerRole(workerId: Id, role: WorkerRole): void {
    this.requireWorker(workerId).changeRole(role);
  }

  activateWorker(workerId: Id): void {
    const worker = this.requireWorker(workerId);
    if (!worker.activate()) {
      return;
    }

    this.apply(
      new WorkerOperationalAccessActivatedEvent(
        this.id,
        worker.id,
        worker.authSubjectId,
        worker.role,
      ),
    );
  }

  deactivateWorker(workerId: Id): void {
    const worker = this.requireWorker(workerId);
    if (!worker.deactivate()) {
      return;
    }

    this.apply(
      new WorkerOperationalAccessDeactivatedEvent(
        this.id,
        worker.id,
        worker.authSubjectId,
        worker.role,
      ),
    );
  }

  authorize(workerId: Id, action: OperationalAction): boolean {
    if (!Object.values(OperationalAction).includes(action)) {
      return false;
    }

    return this.findWorker(workerId)?.authorizes(action) ?? false;
  }

  pullDomainEvents(): DomainEvent[] {
    const events = [...this.getUncommittedEvents()] as DomainEvent[];
    this.commit();
    return events;
  }

  get partnerId(): Id {
    return this._partnerId;
  }

  get name(): OperationName {
    return this._name;
  }

  get kind(): OperationKind {
    return this._kind;
  }

  get sellerId(): Id | null {
    return this._sellerId;
  }

  get roster(): readonly WorkerSnapshot[] {
    return this._workers.map((worker) => worker.toJSON());
  }

  toJSON(): OperationSnapshot {
    return {
      id: this.id.toJSON(),
      partnerId: this._partnerId.toJSON(),
      name: this._name.toJSON(),
      kind: this._kind,
      sellerId: this._sellerId?.toJSON() ?? null,
      workers: this._workers.map((worker) => worker.toJSON()),
    };
  }

  private findWorker(workerId: Id): Worker | undefined {
    Operation.assertId(workerId, 'Worker id');
    return this._workers.find((worker) => worker.id.equals(workerId));
  }

  private requireWorker(workerId: Id): Worker {
    const worker = this.findWorker(workerId);
    if (!worker) {
      throw new Error(`Worker ${workerId.toJSON()} is not in this Operation`);
    }
    return worker;
  }

  private static assertId(id: Id, label: string): void {
    if (!(id instanceof Id)) {
      throw new Error(`${label} is required`);
    }
  }

  private static assertName(name: OperationName): void {
    if (!(name instanceof OperationName)) {
      throw new Error('Operation name is required');
    }
  }

  private static assertKind(kind: OperationKind): void {
    if (!Object.values(OperationKind).includes(kind)) {
      throw new Error(`Unsupported Operation kind: ${String(kind)}`);
    }
  }

  private static assertUniqueWorkerIds(workers: Worker[]): void {
    const ids = workers.map((worker) => worker.id.toJSON());
    if (new Set(ids).size !== ids.length) {
      throw new Error('Operation roster contains duplicate Worker ids');
    }
  }
}
