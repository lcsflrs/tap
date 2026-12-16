import { TransactionHost } from '@nestjs-cls/transactional';
import { afterEach, beforeEach, describe, expect, it, jest } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { Bar } from 'src/domain/model/bar.aggregate';
import { ChargeActivationStatus } from 'src/domain/model/charge-activation-status.enum';
import { OperationKind } from 'src/domain/model/operation-kind.enum';
import { Operation } from 'src/domain/model/operation.aggregate';
import { OperationName } from 'src/domain/model/operation-name';
import { BarRepository } from 'src/domain/repositories/bar.repository';
import { OperationRepository } from 'src/domain/repositories/operation.repository';
import { CreateBarCommand, CreateBarHandler } from './create-bar.handler';

class InMemoryOperationRepository extends OperationRepository {
  readonly records = new Map<string, Operation>();
  saveCalls = 0;

  async save(operation: Operation): Promise<void> {
    this.saveCalls += 1;
    this.records.set(operation.id.toJSON(), operation);
  }

  async update(operation: Operation): Promise<void> {
    this.records.set(operation.id.toJSON(), operation);
  }

  async findById(id: Id): Promise<Operation | null> {
    return this.records.get(id.toJSON()) ?? null;
  }

  async existsByPartnerAndName(
    partnerId: Id,
    name: OperationName,
  ): Promise<boolean> {
    return [...this.records.values()].some(
      (operation) =>
        operation.partnerId.equals(partnerId) && operation.name.equals(name),
    );
  }

  async findByPartnerId(partnerId: Id): Promise<Operation[]> {
    return [...this.records.values()].filter((operation) =>
      operation.partnerId.equals(partnerId),
    );
  }
}

class InMemoryBarRepository extends BarRepository {
  readonly records = new Map<string, Bar>();

  async save(bar: Bar): Promise<void> {
    this.records.set(bar.id.toJSON(), bar);
  }

  async update(bar: Bar): Promise<void> {
    this.records.set(bar.id.toJSON(), bar);
  }

  async findById(id: Id): Promise<Bar | null> {
    return this.records.get(id.toJSON()) ?? null;
  }

  async listByOwnerOperationId(ownerOperationId: Id): Promise<Bar[]> {
    return [...this.records.values()].filter((bar) =>
      bar.ownerOperationId.equals(ownerOperationId),
    );
  }
}

function establishment(id = 'operation-1'): Operation {
  return Operation.createEstablishment(
    new Id(id),
    new Id('partner-1'),
    OperationName.create('Operação'),
  );
}

describe('CreateBarHandler', () => {
  beforeEach(() => {
    jest.spyOn(TransactionHost, 'getInstance').mockReturnValue({
      withTransaction: (...args: unknown[]) => {
        const execute = args.at(-1) as () => Promise<unknown>;
        return execute();
      },
    } as never);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('adiciona somente um Bar à Operation ESTABLISHMENT existente', async () => {
    const operations = new InMemoryOperationRepository();
    const owner = establishment();
    operations.records.set(owner.id.toJSON(), owner);
    const bars = new InMemoryBarRepository();
    const handler = new CreateBarHandler(operations, bars);

    const result = await handler.execute(new CreateBarCommand('operation-1'));

    expect(result).toEqual({
      barId: expect.any(String),
      ownerOperationId: 'operation-1',
    });
    expect(Object.keys(result)).toEqual(['barId', 'ownerOperationId']);
    expect(operations.saveCalls).toBe(0);
    expect(operations.records.size).toBe(1);
    expect(bars.records.get(result.barId)?.toJSON()).toEqual({
      id: result.barId,
      ownerOperationId: 'operation-1',
      chargeActivationStatus: ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
    });
  });

  it('recusa owner Operation ausente antes de persistir Bar', async () => {
    const bars = new InMemoryBarRepository();
    const handler = new CreateBarHandler(
      new InMemoryOperationRepository(),
      bars,
    );

    await expect(
      handler.execute(new CreateBarCommand('operation-missing')),
    ).rejects.toThrow(/Operation operation-missing not found/);
    expect(bars.records.size).toBe(0);
  });

  it('reserva a adição de Bar em EVENT para a fatia futura', async () => {
    const operations = new InMemoryOperationRepository();
    operations.records.set(
      'event-1',
      Operation.fromJSON({
        id: 'event-1',
        partnerId: 'partner-1',
        name: 'Evento futuro',
        kind: OperationKind.EVENT,
        sellerId: null,
        workers: [],
      }),
    );
    const bars = new InMemoryBarRepository();
    const handler = new CreateBarHandler(operations, bars);

    await expect(
      handler.execute(new CreateBarCommand('event-1')),
    ).rejects.toThrow(/only be added to ESTABLISHMENT/);
    expect(bars.records.size).toBe(0);
  });

  it('classifica ownerOperationId vazio como input inválido', async () => {
    const handler = new CreateBarHandler(
      new InMemoryOperationRepository(),
      new InMemoryBarRepository(),
    );

    await expect(handler.execute(new CreateBarCommand(''))).rejects.toThrow(
      /ownerOperationId is required/,
    );
  });
});
