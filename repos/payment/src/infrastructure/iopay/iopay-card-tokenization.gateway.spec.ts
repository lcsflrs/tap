import { afterEach, describe, expect, it, mock } from 'bun:test';
import { IopayCardTokenizationGateway } from './iopay-card-tokenization.gateway';
import { IOPAY_STUB_ACCESS_TOKEN, IOPAY_STUB_TOKENIZE_URL } from './iopay-stub';

const originalFetch = globalThis.fetch;
const originalEnv = {
  IOPAY_API_BASE_URL: process.env.IOPAY_API_BASE_URL,
  IOPAY_AUTH_EMAIL: process.env.IOPAY_AUTH_EMAIL,
  IOPAY_AUTH_SECRET: process.env.IOPAY_AUTH_SECRET,
  IOPAY_AUTH_IO_SELLER_ID: process.env.IOPAY_AUTH_IO_SELLER_ID,
  IOPAY_STUB: process.env.IOPAY_STUB,
};

afterEach(() => {
  globalThis.fetch = originalFetch;
  process.env.IOPAY_API_BASE_URL = originalEnv.IOPAY_API_BASE_URL;
  process.env.IOPAY_AUTH_EMAIL = originalEnv.IOPAY_AUTH_EMAIL;
  process.env.IOPAY_AUTH_SECRET = originalEnv.IOPAY_AUTH_SECRET;
  process.env.IOPAY_AUTH_IO_SELLER_ID = originalEnv.IOPAY_AUTH_IO_SELLER_ID;
  if (originalEnv.IOPAY_STUB === undefined) delete process.env.IOPAY_STUB;
  else process.env.IOPAY_STUB = originalEnv.IOPAY_STUB;
});

function withCredentials(): void {
  process.env.IOPAY_STUB = 'false';
  process.env.IOPAY_API_BASE_URL = 'https://sandbox.api.iopay.com.br/api/';
  process.env.IOPAY_AUTH_EMAIL = 'seller@example.com';
  process.env.IOPAY_AUTH_SECRET = 'secret';
  process.env.IOPAY_AUTH_IO_SELLER_ID = 'seller-id';
}

describe('IopayCardTokenizationGateway', () => {
  it('fails when credentials are missing', async () => {
    process.env.IOPAY_STUB = 'false';
    delete process.env.IOPAY_AUTH_EMAIL;
    delete process.env.IOPAY_AUTH_SECRET;
    delete process.env.IOPAY_AUTH_IO_SELLER_ID;
    const gateway = new IopayCardTokenizationGateway();
    await expect(gateway.createSession()).rejects.toThrow(
      'IOPay credentials are not configured',
    );
  });

  it('posts seller credentials and returns tokenize session', async () => {
    withCredentials();
    const fetchMock = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        expect(String(input)).toBe(
          'https://sandbox.api.iopay.com.br/api/v1/card/authentication',
        );
        expect(init?.method).toBe('POST');
        const body = JSON.parse(String(init?.body)) as {
          email: string;
          secret: string;
          io_seller_id: string;
        };
        expect(body).toEqual({
          email: 'seller@example.com',
          secret: 'secret',
          io_seller_id: 'seller-id',
        });
        return new Response(
          JSON.stringify({ access_token: 'tok_special', expires_in: 120 }),
          { status: 200 },
        );
      },
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const gateway = new IopayCardTokenizationGateway();
    const session = await gateway.createSession();
    expect(session).toEqual({
      accessToken: 'tok_special',
      expiresInSeconds: 120,
      tokenizeUrl:
        'https://sandbox.api.iopay.com.br/api/v1/card/tokenize/token',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reuses a cached token instead of calling IOPay again', async () => {
    withCredentials();
    const fetchMock = mock(
      async () =>
        new Response(
          JSON.stringify({ access_token: 'tok_cached', expires_in: 600 }),
          { status: 200 },
        ),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const gateway = new IopayCardTokenizationGateway();
    const first = await gateway.createSession();
    const second = await gateway.createSession();
    expect(first.accessToken).toBe('tok_cached');
    expect(second.accessToken).toBe('tok_cached');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails when IOPay rejects seller authentication', async () => {
    withCredentials();
    globalThis.fetch = mock(
      async () =>
        new Response(JSON.stringify({ error: 'unauthorized' }), {
          status: 401,
        }),
    ) as unknown as typeof fetch;

    const gateway = new IopayCardTokenizationGateway();
    await expect(gateway.createSession()).rejects.toThrow(
      'IOPay authentication failed',
    );
  });

  it('creates an IOPay buyer with the seller login token', async () => {
    withCredentials();
    const fetchMock = mock(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('auth/login')) {
        return new Response(
          JSON.stringify({ access_token: 'tok_api', expires_in: 3600 }),
          { status: 200 },
        );
      }
      expect(url).toBe('https://sandbox.api.iopay.com.br/api/v1/customer/new');
      return new Response(JSON.stringify({ id: 'cust_1' }), { status: 200 });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const gateway = new IopayCardTokenizationGateway();
    const id = await gateway.ensureBuyer({
      email: 'buyer@example.com',
      firstName: 'Joao',
      lastName: 'Silva',
      taxpayerId: '273.769.940-17',
    });
    expect(id).toBe('cust_1');
  });

  it('associates a tokenize token with the IOPay buyer', async () => {
    withCredentials();
    const fetchMock = mock(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('v1/card/authentication')) {
        return new Response(
          JSON.stringify({ access_token: 'tok_special', expires_in: 600 }),
          { status: 200 },
        );
      }
      expect(url).toBe(
        'https://sandbox.api.iopay.com.br/api/v1/card/associate_token_with_customer',
      );
      return new Response(
        JSON.stringify({ id_card: 'card_9', token: 'tok_abc' }),
        { status: 200 },
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const gateway = new IopayCardTokenizationGateway();
    const card = await gateway.associateToken('cust_1', 'tok_abc');
    expect(card.providerCardId).toBe('card_9');
    expect(card.cardToken).toBe('tok_abc');
  });

  it('stubs session, buyer and associate without calling IOPay', async () => {
    process.env.IOPAY_STUB = 'true';
    const fetchMock = mock(async () => {
      throw new Error('IOPay must not be called in stub mode');
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const gateway = new IopayCardTokenizationGateway();
    const session = await gateway.createSession();
    expect(session).toEqual({
      accessToken: IOPAY_STUB_ACCESS_TOKEN,
      expiresInSeconds: 600,
      tokenizeUrl: IOPAY_STUB_TOKENIZE_URL,
    });

    const buyerId = await gateway.ensureBuyer({
      email: 'buyer@example.com',
      firstName: 'Joao',
      taxpayerId: '273.769.940-17',
    });
    expect(buyerId).toBe('stub-customer-buyer@example.com');

    const card = await gateway.associateToken(buyerId, 'tok_stub');
    expect(card.providerCardId).toBe('stub-card-tok_stub');
    expect(card.cardToken).toBe('tok_stub');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
