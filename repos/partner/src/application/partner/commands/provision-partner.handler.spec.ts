import { TransactionHost } from '@nestjs-cls/transactional';
import { afterEach, beforeEach, describe, expect, it, jest } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { Partner } from 'src/domain/model/partner.aggregate';
import { PartnerRepository } from 'src/domain/repositories/partner.repository';
import {
  ProvisionPartnerCommand,
  ProvisionPartnerHandler,
} from './provision-partner.handler';

const APPROVAL_1 = '9d8ed30b-3c7e-4a95-a34d-a5ef21a9455f';
const APPROVAL_2 = '0b6969d2-102a-4b4d-bd16-8f850bd6bf38';

class InMemoryPartnerRepository extends PartnerRepository {
  readonly records = new Map<string, Partner>();
  saveCalls = 0;

  async save(partner: Partner): Promise<Partner> {
    this.saveCalls += 1;
    const key = partner.onboardingApprovalId.toJSON();
    const existing = this.records.get(key);
    if (existing) {
      return existing;
    }
    this.records.set(key, partner);
    return partner;
  }

  async findById(id: Id): Promise<Partner | null> {
    return (
      [...this.records.values()].find((partner) => partner.id.equals(id)) ??
      null
    );
  }

  async findByOnboardingApprovalId(id: Id): Promise<Partner | null> {
    return this.records.get(id.toJSON()) ?? null;
  }
}

describe('ProvisionPartnerHandler', () => {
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

  it('provisiona uma identidade estável sem evento ou correlationId', async () => {
    const repository = new InMemoryPartnerRepository();
    const handler = new ProvisionPartnerHandler(repository);

    const result = await handler.execute(
      new ProvisionPartnerCommand(APPROVAL_1, 'auth-subject-1'),
    );

    expect(result.partnerId).toBeString();
    expect(Object.keys(result)).toEqual(['partnerId']);
    expect(repository.saveCalls).toBe(1);
    const persisted = await repository.findById(new Id(result.partnerId));
    expect(persisted?.toJSON()).toEqual({
      id: result.partnerId,
      authSubjectId: 'auth-subject-1',
      onboardingApprovalId: APPROVAL_1,
    });
    expect(persisted?.pullDomainEvents()).toEqual([]);
  });

  it('retorna o mesmo Partner em repetição idempotente', async () => {
    const repository = new InMemoryPartnerRepository();
    const handler = new ProvisionPartnerHandler(repository);

    const first = await handler.execute(
      new ProvisionPartnerCommand(APPROVAL_1, 'auth-subject-1'),
    );
    const replay = await handler.execute(
      new ProvisionPartnerCommand(APPROVAL_1, 'auth-subject-1'),
    );

    expect(replay).toEqual(first);
    expect(repository.records.size).toBe(1);
    expect(repository.saveCalls).toBe(1);
  });

  it('permite vários Partners para o mesmo AuthSubject com aprovações distintas', async () => {
    const repository = new InMemoryPartnerRepository();
    const handler = new ProvisionPartnerHandler(repository);

    const first = await handler.execute(
      new ProvisionPartnerCommand(APPROVAL_1, 'auth-subject-1'),
    );
    const second = await handler.execute(
      new ProvisionPartnerCommand(APPROVAL_2, 'auth-subject-1'),
    );

    expect(second.partnerId).not.toBe(first.partnerId);
    expect(repository.records.size).toBe(2);
  });

  it('recusa reutilizar approvalId para outro AuthSubject', async () => {
    const repository = new InMemoryPartnerRepository();
    const handler = new ProvisionPartnerHandler(repository);
    await handler.execute(
      new ProvisionPartnerCommand(APPROVAL_1, 'auth-subject-1'),
    );

    await expect(
      handler.execute(
        new ProvisionPartnerCommand(APPROVAL_1, 'auth-subject-2'),
      ),
    ).rejects.toThrow(/already bound to a different authSubjectId/);
    expect(repository.records.size).toBe(1);
  });

  it('recusa colisão concorrente devolvida pela escrita atômica', async () => {
    const repository = new InMemoryPartnerRepository();
    repository.save = async () =>
      Partner.create(
        new Id('partner-winner'),
        new Id('auth-subject-winner'),
        new Id(APPROVAL_1),
      );
    const handler = new ProvisionPartnerHandler(repository);

    await expect(
      handler.execute(
        new ProvisionPartnerCommand(APPROVAL_1, 'auth-subject-loser'),
      ),
    ).rejects.toThrow(/already bound to a different authSubjectId/);
  });

  it('propaga indisponibilidade de persistência como falha técnica', async () => {
    const repository = new InMemoryPartnerRepository();
    repository.findByOnboardingApprovalId = async () => {
      throw new Error('database unavailable');
    };
    const handler = new ProvisionPartnerHandler(repository);

    await expect(
      handler.execute(
        new ProvisionPartnerCommand(APPROVAL_1, 'auth-subject-1'),
      ),
    ).rejects.toThrow('database unavailable');
    expect(repository.records.size).toBe(0);
  });

  it('classifica identificadores vazios como input inválido', async () => {
    const repository = new InMemoryPartnerRepository();
    const handler = new ProvisionPartnerHandler(repository);

    await expect(
      handler.execute(new ProvisionPartnerCommand('', 'auth-subject-1')),
    ).rejects.toThrow(/approvalId is required/);
    await expect(
      handler.execute(new ProvisionPartnerCommand(APPROVAL_1, '')),
    ).rejects.toThrow(/authSubjectId is required/);
    await expect(
      handler.execute(
        new ProvisionPartnerCommand('approval-not-uuid', 'auth-subject-1'),
      ),
    ).rejects.toThrow(/approvalId must be a UUID/);
    expect(repository.records.size).toBe(0);
  });
});
