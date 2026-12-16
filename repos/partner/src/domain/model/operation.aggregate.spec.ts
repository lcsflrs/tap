import { describe, expect, it } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { OperationSellerSelectedEvent } from '../events/operation-seller-selected.event';
import {
  OPERATION_SELLER_SELECTED_ROUTING_KEY,
  OPERATION_WORKER_ACCESS_ACTIVATED_ROUTING_KEY,
  OPERATION_WORKER_ACCESS_DEACTIVATED_ROUTING_KEY,
} from '../events/routing-keys';
import { WorkerOperationalAccessActivatedEvent } from '../events/worker-operational-access-activated.event';
import { WorkerOperationalAccessDeactivatedEvent } from '../events/worker-operational-access-deactivated.event';
import { OperationalAction } from './operational-action.enum';
import { Operation, OperationSnapshot } from './operation.aggregate';
import { OperationKind } from './operation-kind.enum';
import { OperationName } from './operation-name';
import { WorkerAccessStatus } from './worker-access-status.enum';
import { WorkerRole } from './worker-role.enum';

const ROLE_ACTIONS: ReadonlyArray<readonly [WorkerRole, OperationalAction]> = [
  [WorkerRole.READER, OperationalAction.READ_FICHA],
  [WorkerRole.MOUNTER, OperationalAction.FULFILL_POST_PAYMENT_DELIVERY],
  [WorkerRole.CASHIER, OperationalAction.START_IN_PERSON_CONSUMPTION_SALE],
  [WorkerRole.MANAGER, OperationalAction.MANAGE_OPERATION_AND_ROSTER],
  [WorkerRole.DOORMAN, OperationalAction.ACCESS_DOOR_CHECK_IN],
];

function operation(id = 'operation-1', partnerId = 'partner-1'): Operation {
  return Operation.createEstablishment(
    new Id(id),
    new Id(partnerId),
    OperationName.create('Operação Central'),
  );
}

describe('Operation aggregate', () => {
  it('cria somente ESTABLISHMENT com Partner, nome exato e roster vazio', () => {
    const name = OperationName.create('  Operação Central  ');
    const aggregate = Operation.createEstablishment(
      new Id('operation-1'),
      new Id('partner-1'),
      name,
    );

    expect(aggregate.kind).toBe(OperationKind.ESTABLISHMENT);
    expect(aggregate.partnerId.toJSON()).toBe('partner-1');
    expect(aggregate.name.toJSON()).toBe('  Operação Central  ');
    expect(aggregate.sellerId).toBeNull();
    expect(aggregate.roster).toEqual([]);
    expect(aggregate.pullDomainEvents()).toEqual([]);
  });

  it('exige Partner e nome presente', () => {
    expect(() =>
      Operation.createEstablishment(
        new Id('operation-1'),
        undefined as unknown as Id,
        OperationName.create('Operação'),
      ),
    ).toThrow(/partnerId is required/);
    expect(() => OperationName.create('   ')).toThrow(
      /Operation name is required/,
    );
  });

  it('reserva EVENT no enum e na reidratação sem expor factory de criação', () => {
    expect(Object.values(OperationKind)).toEqual([
      OperationKind.ESTABLISHMENT,
      OperationKind.EVENT,
    ]);
    expect(
      (Operation as unknown as Record<string, unknown>).createEvent,
    ).toBeUndefined();

    const rehydrated = Operation.fromJSON({
      id: 'event-operation-1',
      partnerId: 'partner-1',
      name: 'Evento futuro',
      kind: OperationKind.EVENT,
      sellerId: null,
      workers: [],
    });

    expect(rehydrated.kind).toBe(OperationKind.EVENT);
    expect(rehydrated.pullDomainEvents()).toEqual([]);
  });

  it('seleciona o primeiro Seller e emite o único fato aprovado', () => {
    const aggregate = operation();
    aggregate.selectInitialSeller(new Id('seller-1'));

    const [event] = aggregate.pullDomainEvents();
    expect(aggregate.sellerId?.toJSON()).toBe('seller-1');
    expect(event).toBeInstanceOf(OperationSellerSelectedEvent);
    expect(event.eventType).toBe(OPERATION_SELLER_SELECTED_ROUTING_KEY);
    expect(event.eventVersion).toBe(1);
    expect(event.aggregateType).toBe('Operation');
    expect(event.aggregateId).toBe('operation-1');
    expect(event.toPayload()).toEqual({
      operationId: 'operation-1',
      partnerId: 'partner-1',
      sellerId: 'seller-1',
      selectedAt: event.occurredAt.toISOString(),
    });
  });

  it('mantém a mesma seleção de Seller como repetição idempotente', () => {
    const aggregate = operation();
    aggregate.selectInitialSeller(new Id('seller-1'));
    aggregate.pullDomainEvents();

    aggregate.selectInitialSeller(new Id('seller-1'));

    expect(aggregate.sellerId?.toJSON()).toBe('seller-1');
    expect(aggregate.pullDomainEvents()).toEqual([]);
  });

  it('preserva o Seller inicial quando recebe uma seleção diferente', () => {
    const aggregate = operation();
    aggregate.selectInitialSeller(new Id('seller-1'));
    aggregate.pullDomainEvents();

    expect(() => aggregate.selectInitialSeller(new Id('seller-2'))).toThrow(
      /already has a different seller/,
    );
    expect(aggregate.sellerId?.toJSON()).toBe('seller-1');
    expect(aggregate.pullDomainEvents()).toEqual([]);
  });

  it('aceita exatamente as cinco roles e cria cada Worker INACTIVE', () => {
    expect(Object.values(WorkerRole)).toEqual([
      WorkerRole.READER,
      WorkerRole.MOUNTER,
      WorkerRole.CASHIER,
      WorkerRole.MANAGER,
      WorkerRole.DOORMAN,
    ]);

    const aggregate = operation();
    for (const [index, role] of Object.values(WorkerRole).entries()) {
      aggregate.addWorker(
        new Id(`worker-${index}`),
        new Id(`auth-subject-${index}`),
        role,
      );
    }

    expect(aggregate.roster.map((worker) => worker.role)).toEqual(
      Object.values(WorkerRole),
    );
    expect(
      aggregate.roster.every(
        (worker) => worker.accessStatus === WorkerAccessStatus.INACTIVE,
      ),
    ).toBe(true);
    expect(Object.values(WorkerRole)).not.toContain('PROMOTER');
    expect(() =>
      aggregate.addWorker(
        new Id('worker-promoter'),
        new Id('auth-promoter'),
        'PROMOTER' as WorkerRole,
      ),
    ).toThrow(/Unsupported worker role/);
  });

  it.each(ROLE_ACTIONS)(
    '%s ativo autoriza somente %s',
    (role, expectedAction) => {
      const aggregate = operation();
      const workerId = new Id(`worker-${role}`);
      aggregate.addWorker(workerId, new Id(`auth-${role}`), role);

      for (const action of Object.values(OperationalAction)) {
        expect(aggregate.authorize(workerId, action)).toBe(false);
      }

      aggregate.activateWorker(workerId);
      aggregate.pullDomainEvents();

      for (const action of Object.values(OperationalAction)) {
        expect(aggregate.authorize(workerId, action)).toBe(
          action === expectedAction,
        );
      }
    },
  );

  it('mantém a autorização escopada à Operation do roster', () => {
    const operationA = operation('operation-a');
    const operationB = operation('operation-b');
    const workerId = new Id('worker-a');
    operationA.addWorker(workerId, new Id('auth-a'), WorkerRole.CASHIER);
    operationA.activateWorker(workerId);

    expect(
      operationA.authorize(
        workerId,
        OperationalAction.START_IN_PERSON_CONSUMPTION_SALE,
      ),
    ).toBe(true);
    expect(
      operationB.authorize(
        workerId,
        OperationalAction.START_IN_PERSON_CONSUMPTION_SALE,
      ),
    ).toBe(false);
  });

  it('muda a role preservando identidade e estado de acesso', () => {
    const aggregate = operation();
    const workerId = new Id('worker-1');
    aggregate.addWorker(workerId, new Id('auth-1'), WorkerRole.CASHIER);
    aggregate.activateWorker(workerId);
    aggregate.pullDomainEvents();

    aggregate.changeWorkerRole(workerId, WorkerRole.READER);

    expect(aggregate.roster[0]).toEqual({
      id: 'worker-1',
      authSubjectId: 'auth-1',
      role: WorkerRole.READER,
      accessStatus: WorkerAccessStatus.ACTIVE,
    });
    expect(aggregate.authorize(workerId, OperationalAction.READ_FICHA)).toBe(
      true,
    );
    expect(
      aggregate.authorize(
        workerId,
        OperationalAction.START_IN_PERSON_CONSUMPTION_SALE,
      ),
    ).toBe(false);
    expect(aggregate.pullDomainEvents()).toEqual([]);
  });

  it('emite eventos de acesso somente nas transições efetivas', () => {
    const aggregate = operation();
    const workerId = new Id('worker-1');
    aggregate.addWorker(workerId, new Id('auth-1'), WorkerRole.CASHIER);

    aggregate.activateWorker(workerId);
    const [activated] = aggregate.pullDomainEvents();
    expect(activated).toBeInstanceOf(WorkerOperationalAccessActivatedEvent);
    expect(activated.eventType).toBe(
      OPERATION_WORKER_ACCESS_ACTIVATED_ROUTING_KEY,
    );
    expect(activated.eventVersion).toBe(1);
    expect(activated.toPayload()).toEqual({
      operationId: 'operation-1',
      workerId: 'worker-1',
      authSubjectId: 'auth-1',
      role: WorkerRole.CASHIER,
      activatedAt: activated.occurredAt.toISOString(),
    });

    aggregate.activateWorker(workerId);
    expect(aggregate.pullDomainEvents()).toEqual([]);

    aggregate.deactivateWorker(workerId);
    const [deactivated] = aggregate.pullDomainEvents();
    expect(deactivated).toBeInstanceOf(WorkerOperationalAccessDeactivatedEvent);
    expect(deactivated.eventType).toBe(
      OPERATION_WORKER_ACCESS_DEACTIVATED_ROUTING_KEY,
    );
    expect(deactivated.eventVersion).toBe(1);
    expect(deactivated.toPayload()).toEqual({
      operationId: 'operation-1',
      workerId: 'worker-1',
      authSubjectId: 'auth-1',
      role: WorkerRole.CASHIER,
      deactivatedAt: deactivated.occurredAt.toISOString(),
    });

    aggregate.deactivateWorker(workerId);
    expect(aggregate.pullDomainEvents()).toEqual([]);
  });

  it('serializa e reidrata estado completo sem emitir eventos', () => {
    const aggregate = operation();
    const workerId = new Id('worker-1');
    aggregate.selectInitialSeller(new Id('seller-1'));
    aggregate.addWorker(workerId, new Id('auth-1'), WorkerRole.MANAGER);
    aggregate.activateWorker(workerId);
    aggregate.pullDomainEvents();

    const snapshot = aggregate.toJSON();
    const rehydrated = Operation.fromJSON(snapshot);

    expect(rehydrated.toJSON()).toEqual(snapshot);
    expect(rehydrated.pullDomainEvents()).toEqual([]);
  });

  it('mantém invariantes ao reidratar enum e identidade do roster', () => {
    const invalidKind: OperationSnapshot = {
      id: 'operation-1',
      partnerId: 'partner-1',
      name: 'Operação',
      kind: 'STORE' as OperationKind,
      sellerId: null,
      workers: [],
    };
    expect(() => Operation.fromJSON(invalidKind)).toThrow(
      /Unsupported Operation kind/,
    );

    const duplicateWorkers: OperationSnapshot = {
      ...operation().toJSON(),
      workers: [
        {
          id: 'worker-1',
          authSubjectId: 'auth-1',
          role: WorkerRole.READER,
          accessStatus: WorkerAccessStatus.INACTIVE,
        },
        {
          id: 'worker-1',
          authSubjectId: 'auth-2',
          role: WorkerRole.CASHIER,
          accessStatus: WorkerAccessStatus.INACTIVE,
        },
      ],
    };
    expect(() => Operation.fromJSON(duplicateWorkers)).toThrow(
      /duplicate Worker ids/,
    );
  });
});
