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
import { PartnerDirectory } from 'src/domain/repositories/partner-directory';
import {
  CreateEstablishmentCommand,
  CreateEstablishmentHandler,
} from './create-establishment.handler';

class InMemoryPartnerDirectory extends PartnerDirectory {
  constructor(private readonly ids: Set<string>) {
    super();
  }

  async exists(partnerId: Id): Promise<boolean> {
    return this.ids.has(partnerId.toJSON());
  }
}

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
  saveCalls = 0;

  async save(bar: Bar): Promise<void> {
    this.saveCalls += 1;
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

describe('CreateEstablishmentHandler', () => {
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

  it('persiste ESTABLISHMENT e seu primeiro Bar como roots distintos', async () => {
    const operations = new InMemoryOperationRepository();
    const bars = new InMemoryBarRepository();
    const handler = new CreateEstablishmentHandler(
      new InMemoryPartnerDirectory(new Set(['partner-1'])),
      operations,
      bars,
    );

    const result = await handler.execute(
      new CreateEstablishmentCommand('partner-1', 'Operação Central'),
    );

    expect(Object.keys(result)).toEqual(['operationId', 'initialBarId']);
    expect(operations.saveCalls).toBe(1);
    expect(bars.saveCalls).toBe(1);
    expect(operations.records.get(result.operationId)?.toJSON()).toMatchObject({
      partnerId: 'partner-1',
      name: 'Operação Central',
      kind: OperationKind.ESTABLISHMENT,
      sellerId: null,
      workers: [],
    });
    expect(bars.records.get(result.initialBarId)?.toJSON()).toEqual({
      id: result.initialBarId,
      ownerOperationId: result.operationId,
      chargeActivationStatus: ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
    });
    expect(
      operations.records.get(result.operationId)?.pullDomainEvents(),
    ).toEqual([]);
    expect(bars.records.get(result.initialBarId)?.pullDomainEvents()).toEqual(
      [],
    );
  });

  it('recusa Partner ausente antes de persistir os roots', async () => {
    const operations = new InMemoryOperationRepository();
    const bars = new InMemoryBarRepository();
    const handler = new CreateEstablishmentHandler(
      new InMemoryPartnerDirectory(new Set()),
      operations,
      bars,
    );

    await expect(
      handler.execute(
        new CreateEstablishmentCommand('partner-missing', 'Operação'),
      ),
    ).rejects.toThrow(/Partner partner-missing not found/);
    expect(operations.records.size).toBe(0);
    expect(bars.records.size).toBe(0);
  });

  it('aplica unicidade exata de nome dentro do Partner', async () => {
    const operations = new InMemoryOperationRepository();
    const bars = new InMemoryBarRepository();
    const handler = new CreateEstablishmentHandler(
      new InMemoryPartnerDirectory(new Set(['partner-1'])),
      operations,
      bars,
    );

    await handler.execute(
      new CreateEstablishmentCommand('partner-1', 'Operação'),
    );
    await expect(
      handler.execute(new CreateEstablishmentCommand('partner-1', 'Operação')),
    ).rejects.toThrow(/already used by this Partner/);

    expect(operations.records.size).toBe(1);
    expect(bars.records.size).toBe(1);
  });

  it('permite o mesmo nome exato para Partners distintos', async () => {
    const operations = new InMemoryOperationRepository();
    const bars = new InMemoryBarRepository();
    const handler = new CreateEstablishmentHandler(
      new InMemoryPartnerDirectory(new Set(['partner-1', 'partner-2'])),
      operations,
      bars,
    );

    await handler.execute(
      new CreateEstablishmentCommand('partner-1', 'Operação'),
    );
    await handler.execute(
      new CreateEstablishmentCommand('partner-2', 'Operação'),
    );

    expect(operations.records.size).toBe(2);
    expect(bars.records.size).toBe(2);
  });

  it('propaga falha do primeiro Bar para rollback da transação do handler', async () => {
    const operations = new InMemoryOperationRepository();
    const bars = new InMemoryBarRepository();
    bars.save = async () => {
      throw new Error('bar persistence failed');
    };
    const handler = new CreateEstablishmentHandler(
      new InMemoryPartnerDirectory(new Set(['partner-1'])),
      operations,
      bars,
    );

    await expect(
      handler.execute(new CreateEstablishmentCommand('partner-1', 'Operação')),
    ).rejects.toThrow('bar persistence failed');
    expect(operations.saveCalls).toBe(1);
  });

  it('mantém kind fora do command de criação desta fatia', () => {
    const command = new CreateEstablishmentCommand('partner-1', 'Operação');

    expect(Object.keys(command)).toEqual(['partnerId', 'name']);
    expect(
      (command as unknown as Record<string, unknown>).kind,
    ).toBeUndefined();
  });

  it('classifica identificadores e nomes vazios como input inválido', async () => {
    const handler = new CreateEstablishmentHandler(
      new InMemoryPartnerDirectory(new Set(['partner-1'])),
      new InMemoryOperationRepository(),
      new InMemoryBarRepository(),
    );

    await expect(
      handler.execute(new CreateEstablishmentCommand('', 'Operação')),
    ).rejects.toThrow(/partnerId is required/);
    await expect(
      handler.execute(new CreateEstablishmentCommand('partner-1', '   ')),
    ).rejects.toThrow(/Operation name is required/);
  });
});
