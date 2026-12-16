import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
  mock,
} from 'bun:test';
import type { ConsumeMessage } from 'amqplib';
import {
  DLQ_NAME,
  DLX_NAME,
  HEADER_ATTEMPT,
  HEADER_DLQ_REASON,
  HEADER_ORIGIN_QUEUE,
  HEADER_ORIGINAL_ROUTING_KEY,
} from './retry-topology';

type MockFn = ReturnType<typeof jest.fn>;

type CapturedChannel = {
  assertExchange: MockFn;
  assertQueue: MockFn;
  bindQueue: MockFn;
  prefetch: MockFn;
  consume: MockFn;
  ack: MockFn;
  nack: MockFn;
};

type CapturedWrapper = {
  waitForConnect: MockFn;
  publish: MockFn;
  close: MockFn;
  checkQueue: MockFn;
  setup?: (ch: CapturedChannel) => Promise<void>;
};

const ENV_KEYS = [
  'CONSUMER_RETRY_ENABLED',
  'CONSUMER_RETRY_DELAYS_MS',
  'CONSUMER_RETRY_DELAYS_MS_FAST',
  'CONSUMER_PREFETCH',
  'RABBITMQ_URL',
] as const;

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

let wrappers: CapturedWrapper[] = [];
let confirmChannels: CapturedChannel[] = [];

function makeConfirmChannel(): CapturedChannel {
  return {
    assertExchange: jest.fn(async () => ({})),
    assertQueue: jest.fn(async () => ({})),
    bindQueue: jest.fn(async () => undefined),
    prefetch: jest.fn(async () => undefined),
    consume: jest.fn(async () => ({ consumerTag: 'ctag' })),
    ack: jest.fn(),
    nack: jest.fn(),
  };
}

function makeWrapper(
  setup?: (ch: CapturedChannel) => Promise<void>,
): CapturedWrapper {
  const confirm = makeConfirmChannel();
  confirmChannels.push(confirm);
  const wrapper: CapturedWrapper = {
    setup,
    waitForConnect: jest.fn(async () => {
      if (setup) await setup(confirm);
    }),
    publish: jest.fn(async () => true),
    close: jest.fn(async () => undefined),
    checkQueue: jest.fn(async () => ({
      messageCount: 0,
      consumerCount: 0,
      queue: DLQ_NAME,
    })),
  };
  wrappers.push(wrapper);
  return wrapper;
}

mock.module('amqp-connection-manager', () => ({
  connect: () => ({
    on: jest.fn(),
    createChannel: ({
      setup,
    }: {
      setup?: (ch: CapturedChannel) => Promise<void>;
    }) => makeWrapper(setup),
    close: jest.fn(async () => undefined),
  }),
}));

// Loaded after mock.module so the service picks up the mocked connection.
// beforeAll instead of top-level await: the kernel typechecks as CommonJS.
let RabbitmqService: typeof import('./rabbitmq.service').RabbitmqService;
let EXCHANGE_NAME: typeof import('./rabbitmq.service').EXCHANGE_NAME;
let PoisonMessageError: typeof import('./poison-message.error').PoisonMessageError;

beforeAll(async () => {
  ({ RabbitmqService, EXCHANGE_NAME } = await import('./rabbitmq.service'));
  ({ PoisonMessageError } = await import('./poison-message.error'));
});

function envelope(overrides: Record<string, unknown> = {}) {
  return {
    eventId: 'evt-1',
    eventType: 'payment.approved',
    eventVersion: 1,
    occurredAt: new Date().toISOString(),
    producer: 'payment-service',
    correlationId: 'corr-1',
    payload: { orderId: 'ord-1' },
    ...overrides,
  };
}

function makeMsg(
  body: unknown,
  headers: Record<string, unknown> = {},
  routingKey = 'payment.approved',
): ConsumeMessage {
  return {
    content: Buffer.from(
      typeof body === 'string' ? body : JSON.stringify(body),
    ),
    fields: {
      deliveryTag: 1,
      redelivered: false,
      exchange: EXCHANGE_NAME,
      routingKey,
      consumerTag: 'ctag',
    },
    properties: {
      contentType: 'application/json',
      headers,
    },
  } as unknown as ConsumeMessage;
}

async function bootService(): Promise<{
  service: InstanceType<typeof RabbitmqService>;
  publishChannel: CapturedWrapper;
}> {
  const service = new RabbitmqService();
  await service.onModuleInit();
  // First wrapper is the publish channel created in onModuleInit.
  const publishChannel = wrappers[0];
  return { service, publishChannel };
}

async function subscribeAndGet(
  service: InstanceType<typeof RabbitmqService>,
  options?: Parameters<InstanceType<typeof RabbitmqService>['subscribe']>[3],
): Promise<{
  channel: CapturedChannel;
  deliver: (msg: ConsumeMessage) => Promise<void>;
  handler: MockFn;
}> {
  const handler = jest.fn(async () => undefined);
  const before = confirmChannels.length;
  await service.subscribe(
    'order.saga.payment.approved',
    ['payment.approved'],
    handler,
    options,
  );
  const channel = confirmChannels[before];
  const consumeCall = channel.consume.mock.calls[0];
  const onMessage = consumeCall[1] as (msg: ConsumeMessage | null) => void;
  return {
    channel,
    handler,
    deliver: async (msg) => {
      onMessage(msg);
      // handleDelivery is fire-and-forget (void); yield the microtask queue.
      await new Promise((r) => setImmediate(r));
      await new Promise((r) => setImmediate(r));
    },
  };
}

describe('RabbitmqService retry / DLQ', () => {
  let envSnap: Record<string, string | undefined>;

  beforeEach(() => {
    envSnap = snapshotEnv();
    wrappers = [];
    confirmChannels = [];
    process.env.CONSUMER_RETRY_ENABLED = 'true';
    process.env.CONSUMER_RETRY_DELAYS_MS = '10,20,30';
    process.env.CONSUMER_RETRY_DELAYS_MS_FAST = '5,10,15';
    delete process.env.RABBITMQ_URL;
  });

  afterEach(async () => {
    restoreEnv(envSnap);
    jest.clearAllMocks();
  });

  it('acks on successful handler', async () => {
    const { service } = await bootService();
    const { channel, deliver, handler } = await subscribeAndGet(service);
    const msg = makeMsg(envelope());
    await deliver(msg);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(channel.ack).toHaveBeenCalledWith(msg);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  it('schedules first retry on transient error and acks original', async () => {
    const { service, publishChannel } = await bootService();
    const { channel, deliver, handler } = await subscribeAndGet(service);
    handler.mockImplementationOnce(async () => {
      throw new Error('postgres timeout');
    });
    const msg = makeMsg(envelope());
    await deliver(msg);

    expect(publishChannel.publish).toHaveBeenCalledTimes(1);
    const [exchange, routingKey, , options] =
      publishChannel.publish.mock.calls[0];
    expect(exchange).toBe('tap-eda.retry.10ms');
    expect(routingKey).toBe('order.saga.payment.approved');
    expect(options.headers[HEADER_ATTEMPT]).toBe(1);
    expect(options.headers[HEADER_ORIGIN_QUEUE]).toBe(
      'order.saga.payment.approved',
    );
    expect(options.headers[HEADER_ORIGINAL_ROUTING_KEY]).toBe(
      'payment.approved',
    );
    expect(channel.ack).toHaveBeenCalledWith(msg);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  it('escalates x-tap-attempt across retry levels', async () => {
    const { service, publishChannel } = await bootService();
    const { channel, deliver, handler } = await subscribeAndGet(service);
    handler.mockImplementation(async () => {
      throw new Error('still down');
    });

    const msg1 = makeMsg(envelope(), { [HEADER_ATTEMPT]: 1 });
    await deliver(msg1);
    expect(publishChannel.publish.mock.calls[0][0]).toBe('tap-eda.retry.20ms');
    expect(publishChannel.publish.mock.calls[0][3].headers[HEADER_ATTEMPT]).toBe(
      2,
    );
    expect(channel.ack).toHaveBeenCalledWith(msg1);

    const msg2 = makeMsg(envelope(), { [HEADER_ATTEMPT]: 2 });
    await deliver(msg2);
    expect(publishChannel.publish.mock.calls[1][0]).toBe('tap-eda.retry.30ms');
    expect(publishChannel.publish.mock.calls[1][3].headers[HEADER_ATTEMPT]).toBe(
      3,
    );
  });

  it('publishes to DLX with headers when retries are exhausted', async () => {
    const { service, publishChannel } = await bootService();
    const { channel, deliver, handler } = await subscribeAndGet(service);
    handler.mockImplementation(async () => {
      throw new Error('permanent flake');
    });

    const msg = makeMsg(envelope(), { [HEADER_ATTEMPT]: 3 });
    await deliver(msg);

    expect(publishChannel.publish).toHaveBeenCalledTimes(1);
    const [exchange, routingKey, , options] =
      publishChannel.publish.mock.calls[0];
    expect(exchange).toBe(DLX_NAME);
    expect(routingKey).toBe('order.saga.payment.approved');
    expect(options.headers[HEADER_DLQ_REASON]).toBe('retries-exhausted');
    expect(options.headers[HEADER_ATTEMPT]).toBe(3);
    expect(options.headers[HEADER_ORIGIN_QUEUE]).toBe(
      'order.saga.payment.approved',
    );
    expect(channel.ack).toHaveBeenCalledWith(msg);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  it('nacks PoisonMessageError without publishing to retry', async () => {
    const { service, publishChannel } = await bootService();
    const { channel, deliver, handler } = await subscribeAndGet(service);
    handler.mockImplementation(async () => {
      throw new PoisonMessageError('Invalid envelope');
    });
    const msg = makeMsg(envelope());
    await deliver(msg);

    expect(publishChannel.publish).not.toHaveBeenCalled();
    expect(channel.nack).toHaveBeenCalledWith(msg, false, false);
    expect(channel.ack).not.toHaveBeenCalled();
  });

  it('nacks invalid JSON without publishing to retry', async () => {
    const { service, publishChannel } = await bootService();
    const { channel, deliver } = await subscribeAndGet(service);
    const msg = makeMsg('{not-json');
    await deliver(msg);

    expect(publishChannel.publish).not.toHaveBeenCalled();
    expect(channel.nack).toHaveBeenCalledWith(msg, false, false);
    expect(channel.ack).not.toHaveBeenCalled();
  });

  it('acks and drops when retryPolicy is false (realtime exemption)', async () => {
    const { service, publishChannel } = await bootService();
    const { channel, deliver, handler } = await subscribeAndGet(service, {
      retryPolicy: false,
      exclusive: true,
      autoDelete: true,
      durable: false,
    });
    handler.mockImplementation(async () => {
      throw new Error('fan-out failure');
    });
    const msg = makeMsg(envelope());
    await deliver(msg);

    expect(publishChannel.publish).not.toHaveBeenCalled();
    expect(channel.ack).toHaveBeenCalledWith(msg);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  it('passes original routing key to handler after a retry delivery', async () => {
    const { service } = await bootService();
    const { deliver, handler } = await subscribeAndGet(service);
    const msg = makeMsg(envelope(), {
      [HEADER_ORIGINAL_ROUTING_KEY]: 'payment.approved',
    }, 'order.saga.payment.approved');
    await deliver(msg);
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: 'evt-1' }),
      'payment.approved',
    );
  });

  it('nacks with requeue when scheduling retry publish fails', async () => {
    const { service, publishChannel } = await bootService();
    publishChannel.publish.mockImplementation(async () => {
      throw new Error('broker down');
    });
    const { channel, deliver, handler } = await subscribeAndGet(service);
    handler.mockImplementation(async () => {
      throw new Error('handler boom');
    });
    const msg = makeMsg(envelope());
    // RETRY_PUBLISH_FAILURE_BACKOFF_MS = 1000
    const started = Date.now();
    await deliver(msg);
    // deliver only yields microtasks; wait for the backoff + nack.
    await new Promise((r) => setTimeout(r, 1100));
    expect(Date.now() - started).toBeGreaterThanOrEqual(1000);
    expect(channel.nack).toHaveBeenCalledWith(msg, false, true);
    expect(channel.ack).not.toHaveBeenCalled();
  });

  it('declares work queue with deadLetterExchange when retry is enabled', async () => {
    const { service } = await bootService();
    const { channel } = await subscribeAndGet(service);
    expect(channel.assertQueue).toHaveBeenCalledWith(
      'order.saga.payment.approved',
      expect.objectContaining({ deadLetterExchange: DLX_NAME }),
    );
    expect(channel.assertExchange).toHaveBeenCalledWith(
      'tap-eda.retry.10ms',
      'fanout',
      { durable: true },
    );
  });

  it('sets prefetch 10 on the consume channel by default', async () => {
    delete process.env.CONSUMER_PREFETCH;
    const { service } = await bootService();
    const { channel } = await subscribeAndGet(service);
    expect(channel.prefetch).toHaveBeenCalledWith(10);
    expect(channel.prefetch.mock.invocationCallOrder[0]).toBeLessThan(
      channel.consume.mock.invocationCallOrder[0],
    );
  });

  it('reads prefetch from CONSUMER_PREFETCH', async () => {
    process.env.CONSUMER_PREFETCH = '3';
    const { service } = await bootService();
    const { channel } = await subscribeAndGet(service);
    expect(channel.prefetch).toHaveBeenCalledWith(3);
  });

  it('logs actionable message on PRECONDITION_FAILED during assertQueue', async () => {
    const { service } = await bootService();
    const errorSpy = jest.spyOn((service as any).logger, 'error');
    // Force the next subscribe's assertQueue to fail with 406.
    const failing = makeConfirmChannel();
    failing.assertQueue.mockImplementation(async () => {
      const err = Object.assign(new Error('PRECONDITION_FAILED'), {
        code: 406,
      });
      throw err;
    });
    // Replace createChannel temporarily by pushing a wrapper whose setup
    // uses our failing channel — easier: patch connection.createChannel.
    const conn = (service as any).connection;
    conn.createChannel = ({
      setup,
    }: {
      setup: (ch: CapturedChannel) => Promise<void>;
    }) => {
      const wrapper = makeWrapper(async () => {
        await setup(failing);
      });
      return wrapper;
    };

    await expect(
      service.subscribe('legacy.queue', ['x'], async () => undefined),
    ).rejects.toBeTruthy();

    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('PRECONDITION_FAILED'),
    );
    errorSpy.mockRestore();
  });
});
