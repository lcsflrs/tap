import { Logger } from '@nestjs/common';
import { PrismaClient } from '../../../generated/prisma/client';
import { OutboxStatus } from '../../../generated/prisma/enums';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';
import { OutboxWorkerService } from './outbox-worker.service';

type MockPrisma = {
  messageOutbox: {
    findMany: jest.Mock;
    update: jest.Mock;
  };
};

type MockRabbit = {
  publish: jest.Mock;
};

function makePrisma(): MockPrisma {
  return {
    messageOutbox: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
  };
}

function makeRabbit(): MockRabbit {
  return { publish: jest.fn() };
}

function pendingRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'outbox-1',
    routingKey: 'order.created',
    envelope: { eventId: 'evt-1', eventType: 'order.created' },
    attempts: 0,
    ...overrides,
  };
}

const ENV_KEYS = [
  'OUTBOX_WORKER_ENABLED',
  'OUTBOX_POLL_MS',
  'OUTBOX_BATCH_SIZE',
  'OUTBOX_MAX_ATTEMPTS',
  'OUTBOX_SHUTDOWN_DRAIN_MS',
  'OUTBOX_POST_PUBLISH_BACKOFF_MS',
] as const;

function withEnv(
  env: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>,
): void {
  for (const key of ENV_KEYS) {
    if (key in env) {
      const value = env[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function snapshotEnv(): Record<string, string | undefined> {
  const snap: Record<string, string | undefined> = {};
  for (const key of ENV_KEYS) snap[key] = process.env[key];
  return snap;
}

function restoreEnv(snap: Record<string, string | undefined>): void {
  for (const key of ENV_KEYS) {
    if (snap[key] === undefined) delete process.env[key];
    else process.env[key] = snap[key];
  }
}

describe('OutboxWorkerService', () => {
  let envSnap: Record<string, string | undefined>;
  let prisma: MockPrisma;
  let rabbit: MockRabbit;

  beforeEach(() => {
    envSnap = snapshotEnv();
    // Defaults rápidos para todos os testes. Backoff=0 mantém retries instantâneos.
    withEnv({
      OUTBOX_WORKER_ENABLED: 'true',
      OUTBOX_POLL_MS: '999999',
      OUTBOX_BATCH_SIZE: '10',
      OUTBOX_MAX_ATTEMPTS: '3',
      OUTBOX_SHUTDOWN_DRAIN_MS: '200',
      OUTBOX_POST_PUBLISH_BACKOFF_MS: '0,0,0',
    });
    prisma = makePrisma();
    rabbit = makeRabbit();
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    restoreEnv(envSnap);
  });

  function buildWorker(): OutboxWorkerService {
    return new OutboxWorkerService(
      prisma as unknown as PrismaClient,
      rabbit as unknown as RabbitmqService,
    );
  }

  // Acesso directo ao método privado por conveniência nos testes.
  function dispatch(worker: OutboxWorkerService): Promise<void> {
    return (
      worker as unknown as { dispatchPending(): Promise<void> }
    ).dispatchPending();
  }

  describe('happy path', () => {
    it('publica no broker e marca PUBLISHED', async () => {
      const row = pendingRow();
      prisma.messageOutbox.findMany.mockResolvedValueOnce([row]);
      rabbit.publish.mockResolvedValueOnce(undefined);
      prisma.messageOutbox.update.mockResolvedValueOnce({});

      const worker = buildWorker();
      await dispatch(worker);

      expect(rabbit.publish).toHaveBeenCalledTimes(1);
      expect(rabbit.publish).toHaveBeenCalledWith(row.routingKey, row.envelope);
      expect(prisma.messageOutbox.update).toHaveBeenCalledTimes(1);
      expect(prisma.messageOutbox.update).toHaveBeenCalledWith({
        where: { id: row.id },
        data: expect.objectContaining({
          status: OutboxStatus.PUBLISHED,
          publishedAt: expect.any(Date),
          lastError: null,
        }),
      });
    });

    it('processa lote inteiro em ordem', async () => {
      const a = pendingRow({ id: 'a' });
      const b = pendingRow({ id: 'b' });
      const c = pendingRow({ id: 'c' });
      prisma.messageOutbox.findMany.mockResolvedValueOnce([a, b, c]);
      rabbit.publish.mockResolvedValue(undefined);
      prisma.messageOutbox.update.mockResolvedValue({});

      const worker = buildWorker();
      await dispatch(worker);

      const calledIds = rabbit.publish.mock.calls.map((c) => c[0]);
      expect(calledIds).toEqual(['order.created', 'order.created', 'order.created']);
      const updatedIds = prisma.messageOutbox.update.mock.calls.map(
        (c) => c[0].where.id,
      );
      expect(updatedIds).toEqual(['a', 'b', 'c']);
    });
  });

  describe('falha de envio', () => {
    it('incrementa attempts e mantém PENDING quando ainda há margem', async () => {
      const row = pendingRow({ attempts: 0 });
      prisma.messageOutbox.findMany.mockResolvedValueOnce([row]);
      rabbit.publish.mockRejectedValueOnce(new Error('broker down'));
      prisma.messageOutbox.update.mockResolvedValueOnce({});

      const worker = buildWorker();
      await dispatch(worker);

      expect(prisma.messageOutbox.update).toHaveBeenCalledWith({
        where: { id: row.id },
        data: {
          attempts: 1,
          lastError: 'broker down',
          status: OutboxStatus.PENDING,
        },
      });
    });

    it('marca FAILED ao atingir maxAttempts', async () => {
      withEnv({ OUTBOX_MAX_ATTEMPTS: '3' });
      const row = pendingRow({ attempts: 2 });
      prisma.messageOutbox.findMany.mockResolvedValueOnce([row]);
      rabbit.publish.mockRejectedValueOnce(new Error('still failing'));
      prisma.messageOutbox.update.mockResolvedValueOnce({});

      const worker = buildWorker();
      await dispatch(worker);

      expect(prisma.messageOutbox.update).toHaveBeenCalledWith({
        where: { id: row.id },
        data: {
          attempts: 3,
          lastError: 'still failing',
          status: OutboxStatus.FAILED,
        },
      });
    });

    it('se o update da falha também falhar, loga e segue em frente', async () => {
      const row = pendingRow();
      prisma.messageOutbox.findMany.mockResolvedValueOnce([row]);
      rabbit.publish.mockRejectedValueOnce(new Error('publish boom'));
      prisma.messageOutbox.update.mockRejectedValueOnce(new Error('db boom'));

      const worker = buildWorker();
      await expect(dispatch(worker)).resolves.toBeUndefined();
      expect(Logger.prototype.error).toHaveBeenCalled();
    });
  });

  describe('retry pós-publish', () => {
    it('recupera se o update falhar e depois passar', async () => {
      const row = pendingRow();
      prisma.messageOutbox.findMany.mockResolvedValueOnce([row]);
      rabbit.publish.mockResolvedValueOnce(undefined);
      prisma.messageOutbox.update
        .mockRejectedValueOnce(new Error('deadlock'))
        .mockResolvedValueOnce({});

      const worker = buildWorker();
      await dispatch(worker);

      expect(rabbit.publish).toHaveBeenCalledTimes(1);
      expect(prisma.messageOutbox.update).toHaveBeenCalledTimes(2);
      // Ambas as chamadas devem tentar marcar PUBLISHED (mesma payload).
      for (const call of prisma.messageOutbox.update.mock.calls) {
        expect(call[0].data.status).toBe(OutboxStatus.PUBLISHED);
      }
      expect(Logger.prototype.warn).toHaveBeenCalledWith(
        expect.stringContaining('marked PUBLISHED after 1 retries'),
      );
    });

    it('desiste após esgotar retries sem mexer na linha', async () => {
      const row = pendingRow();
      prisma.messageOutbox.findMany.mockResolvedValueOnce([row]);
      rabbit.publish.mockResolvedValueOnce(undefined);
      prisma.messageOutbox.update.mockRejectedValue(new Error('db down'));

      const worker = buildWorker();
      await dispatch(worker);

      // 1 tentativa inicial + 3 backoffs = 4 tentativas. Todas falham.
      expect(prisma.messageOutbox.update).toHaveBeenCalledTimes(4);
      // Nunca foi chamado com status diferente de PUBLISHED: a linha fica
      // como estava (PENDING), próximo ciclo republica.
      for (const call of prisma.messageOutbox.update.mock.calls) {
        expect(call[0].data.status).toBe(OutboxStatus.PUBLISHED);
      }
      expect(Logger.prototype.error).toHaveBeenCalledWith(
        expect.stringContaining('published to broker but DB update failed'),
        expect.anything(),
      );
    });

    it('publica apenas UMA vez mesmo quando o update falha várias vezes', async () => {
      const row = pendingRow();
      prisma.messageOutbox.findMany.mockResolvedValueOnce([row]);
      rabbit.publish.mockResolvedValueOnce(undefined);
      prisma.messageOutbox.update.mockRejectedValue(new Error('db down'));

      const worker = buildWorker();
      await dispatch(worker);

      // Invariante crítica do padrão outbox: publish só acontece uma vez por ciclo.
      expect(rabbit.publish).toHaveBeenCalledTimes(1);
    });
  });

  describe('controlo de execução', () => {
    it('respeita OUTBOX_WORKER_ENABLED=false', async () => {
      withEnv({ OUTBOX_WORKER_ENABLED: 'false' });
      const worker = buildWorker();
      worker.onApplicationBootstrap();

      await dispatch(worker);
      expect(prisma.messageOutbox.findMany).not.toHaveBeenCalled();
    });

    it('não corre dois dispatchs em paralelo', async () => {
      let resolveFirst: (v: unknown[]) => void = () => undefined;
      const firstFindMany = new Promise<unknown[]>((resolve) => {
        resolveFirst = resolve;
      });
      prisma.messageOutbox.findMany
        .mockReturnValueOnce(firstFindMany)
        .mockResolvedValueOnce([]);

      const worker = buildWorker();
      const p1 = dispatch(worker);
      const p2 = dispatch(worker); // deve ser no-op enquanto p1 não termina

      await p2;
      expect(prisma.messageOutbox.findMany).toHaveBeenCalledTimes(1);

      resolveFirst([]);
      await p1;
    });

    it('onModuleDestroy aguarda a iteração em curso terminar', async () => {
      let resolvePublish: () => void = () => undefined;
      const publishPromise = new Promise<void>((r) => {
        resolvePublish = r;
      });
      prisma.messageOutbox.findMany.mockResolvedValueOnce([pendingRow()]);
      rabbit.publish.mockReturnValueOnce(publishPromise);
      prisma.messageOutbox.update.mockResolvedValueOnce({});

      const worker = buildWorker();
      const inflight = dispatch(worker);

      // Começa a destruir com trabalho em voo.
      const destroyPromise = worker.onModuleDestroy();

      // Dá um tick para o loop de drain começar.
      await new Promise((r) => setImmediate(r));
      let destroyed = false;
      void destroyPromise.then(() => {
        destroyed = true;
      });

      // Enquanto o publish não resolver, destroy não pode voltar.
      await new Promise((r) => setImmediate(r));
      expect(destroyed).toBe(false);

      resolvePublish();
      await inflight;
      await destroyPromise;
    });

    it('onModuleDestroy respeita timeout se drain demorar demais', async () => {
      withEnv({ OUTBOX_SHUTDOWN_DRAIN_MS: '50' });
      const never = new Promise<void>(() => undefined);
      prisma.messageOutbox.findMany.mockResolvedValueOnce([pendingRow()]);
      rabbit.publish.mockReturnValueOnce(never);

      const worker = buildWorker();
      void dispatch(worker); // fica preso
      await new Promise((r) => setImmediate(r));

      const start = Date.now();
      await worker.onModuleDestroy();
      const elapsed = Date.now() - start;

      expect(elapsed).toBeGreaterThanOrEqual(45);
      expect(Logger.prototype.warn).toHaveBeenCalledWith(
        expect.stringContaining('Outbox drain timeout'),
      );
    });
  });
});
