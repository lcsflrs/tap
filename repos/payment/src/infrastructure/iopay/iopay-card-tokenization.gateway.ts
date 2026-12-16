import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  AssociatedCard,
  CardTokenizationGateway,
  CardTokenizationSession,
  IopayBuyerInput,
} from 'src/domain/repositories/card-tokenization.gateway';
import {
  IOPAY_STUB_ACCESS_TOKEN,
  IOPAY_STUB_TOKENIZE_URL,
  isIopayStubEnabled,
} from './iopay-stub';

const DEFAULT_BASE_URL = 'https://sandbox.api.iopay.com.br/api/';
const CACHE_SKEW_SECONDS = 10;
const DEFAULT_SPECIAL_EXPIRES_IN = 600;
const DEFAULT_API_EXPIRES_IN = 3600;

type CachedToken = {
  accessToken: string;
  expiresAtEpoch: number;
};

@Injectable()
export class IopayCardTokenizationGateway extends CardTokenizationGateway {
  private readonly logger = new Logger(IopayCardTokenizationGateway.name);
  private specialToken: CachedToken | null = null;
  private apiToken: CachedToken | null = null;

  async createSession(): Promise<CardTokenizationSession> {
    if (isIopayStubEnabled()) {
      this.logger.warn('IOPay stub: simulating tokenization session');
      return {
        accessToken: IOPAY_STUB_ACCESS_TOKEN,
        expiresInSeconds: DEFAULT_SPECIAL_EXPIRES_IN,
        tokenizeUrl: IOPAY_STUB_TOKENIZE_URL,
      };
    }

    const accessToken = await this.bearer('special');
    const now = Math.floor(Date.now() / 1000);
    return {
      accessToken,
      expiresInSeconds: Math.max(
        0,
        (this.specialToken?.expiresAtEpoch ?? now) - now,
      ),
      tokenizeUrl: `${this.baseUrl()}v1/card/tokenize/token`,
    };
  }

  async ensureBuyer(input: IopayBuyerInput): Promise<string> {
    if (isIopayStubEnabled()) {
      this.logger.warn('IOPay stub: simulating buyer create');
      return `stub-customer-${input.email}`;
    }

    const token = await this.bearer('api');
    const body: Record<string, unknown> = {
      first_name: input.firstName,
      email: input.email,
      taxpayer_id: input.taxpayerId,
    };
    if (input.lastName) body.last_name = input.lastName;
    if (input.phoneNumber) body.phone_number = input.phoneNumber;

    const { response, payload } = await this.postJson(
      `${this.baseUrl()}v1/customer/new`,
      body,
      token,
    );

    if (response.status === 409) {
      const existingId = this.readId(payload, [
        'id',
        'id_customer',
        'customer_id',
        'idCustomer',
      ]);
      if (existingId) return existingId;
      this.logger.warn(
        `IOPay buyer already exists: ${JSON.stringify(payload)}`,
      );
      throw new BadGatewayException(
        'IOPay buyer already exists but id was not returned',
      );
    }

    if (!response.ok) {
      this.logger.warn(
        `IOPay create buyer failed [${response.status}]: ${JSON.stringify(payload)}`,
      );
      throw new BadGatewayException('IOPay create buyer failed');
    }

    const id = this.readId(payload, [
      'id',
      'id_customer',
      'customer_id',
      'idCustomer',
    ]);
    if (!id) {
      throw new BadGatewayException('IOPay create buyer returned no id');
    }
    return id;
  }

  async associateToken(
    iopayCustomerId: string,
    token: string,
  ): Promise<AssociatedCard> {
    if (isIopayStubEnabled()) {
      this.logger.warn(
        `IOPay stub: simulating card associate for ${iopayCustomerId}`,
      );
      return {
        providerCardId: `stub-card-${token}`,
        cardToken: token,
        first4Digits: '',
        last4Digits: '',
        brand: '',
        expirationMonth: '',
        expirationYear: '',
        holderName: '',
      };
    }

    const special = await this.bearer('special');
    const { response, payload } = await this.postJson(
      `${this.baseUrl()}v1/card/associate_token_with_customer`,
      { id_customer: iopayCustomerId, token },
      special,
    );

    if (!response.ok) {
      this.logger.warn(
        `IOPay associate card failed [${response.status}]: ${JSON.stringify(payload)}`,
      );
      throw new BadGatewayException('IOPay associate card failed');
    }

    const card = this.readAssociatedCard(payload, token);
    if (!card.providerCardId) {
      throw new BadGatewayException('IOPay associate card returned no card id');
    }
    return card;
  }

  private async bearer(kind: 'special' | 'api'): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const cached = kind === 'special' ? this.specialToken : this.apiToken;
    if (cached && cached.expiresAtEpoch - CACHE_SKEW_SECONDS > now) {
      return cached.accessToken;
    }

    const credentials = this.readCredentials();
    const url =
      kind === 'special'
        ? `${this.baseUrl()}v1/card/authentication`
        : `${this.baseUrl()}auth/login`;
    const { response, payload } = await this.postJson(url, {
      email: credentials.email,
      secret: credentials.secret,
      io_seller_id: credentials.sellerId,
    });

    if (!response.ok) {
      const label =
        kind === 'special'
          ? 'IOPay authentication failed'
          : 'IOPay seller login failed';
      this.logger.warn(
        `${label} [${response.status}]: ${JSON.stringify(payload)}`,
      );
      throw new BadGatewayException(label);
    }

    const accessToken = this.readAccessToken(payload);
    const fallback =
      kind === 'special' ? DEFAULT_SPECIAL_EXPIRES_IN : DEFAULT_API_EXPIRES_IN;
    const expiresInSeconds = this.readExpiresIn(payload, fallback);
    const next: CachedToken = {
      accessToken,
      expiresAtEpoch: now + expiresInSeconds,
    };
    if (kind === 'special') this.specialToken = next;
    else this.apiToken = next;
    return accessToken;
  }

  private readCredentials(): {
    email: string;
    secret: string;
    sellerId: string;
  } {
    const email = process.env.IOPAY_AUTH_EMAIL?.trim() ?? '';
    const secret = process.env.IOPAY_AUTH_SECRET?.trim() ?? '';
    const sellerId = process.env.IOPAY_AUTH_IO_SELLER_ID?.trim() ?? '';
    if (!email || !secret || !sellerId) {
      throw new ServiceUnavailableException(
        'IOPay credentials are not configured',
      );
    }
    return { email, secret, sellerId };
  }

  private baseUrl(): string {
    const raw = process.env.IOPAY_API_BASE_URL?.trim() || DEFAULT_BASE_URL;
    return raw.endsWith('/') ? raw : `${raw}/`;
  }

  private async postJson(
    url: string,
    body: unknown,
    bearer?: string,
  ): Promise<{ response: Response; payload: unknown }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (bearer) headers.Authorization = `Bearer ${bearer}`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`IOPay request failed (${url}): ${message}`);
      throw new ServiceUnavailableException('IOPay request unavailable');
    }

    return { response, payload: await this.parseBody(response) };
  }

  private async parseBody(response: Response): Promise<unknown> {
    const text = await response.text();
    if (!text) return {};
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return { raw: text };
    }
  }

  private readAccessToken(payload: unknown): string {
    const token = this.readId(payload, ['access_token', 'accessToken']);
    if (!token) {
      throw new BadGatewayException('IOPay authentication returned no token');
    }
    return token;
  }

  private readExpiresIn(payload: unknown, fallback: number): number {
    const root = this.asRecord(payload);
    const nested = this.asRecord(root.data);
    const value =
      root.expires_in ??
      root.expiresIn ??
      nested.expires_in ??
      nested.expiresIn;
    if (typeof value === 'number' && value > 0) return Math.floor(value);
    return fallback;
  }

  private readAssociatedCard(
    payload: unknown,
    fallbackToken: string,
  ): AssociatedCard {
    const root = this.asRecord(payload);
    const cardRecord = this.asRecord(root.card);
    const cards = Array.isArray(root.cards) ? root.cards : [];
    const lastCard = this.asRecord(cards[cards.length - 1]);
    const src =
      Object.keys(cardRecord).length > 0
        ? cardRecord
        : Object.keys(lastCard).length > 0
          ? lastCard
          : root;

    return {
      providerCardId: this.readId(src, ['id_card', 'idCard', 'card_id', 'id']),
      cardToken: this.readId(src, ['token', 'id']) || fallbackToken,
      first4Digits: this.readId(src, ['first4_digits', 'first4Digits']),
      last4Digits: this.readId(src, ['last4_digits', 'last4Digits']),
      brand: this.readId(src, ['brand', 'card_brand', 'cardBrand']),
      expirationMonth: this.readId(src, [
        'expiration_month',
        'expirationMonth',
      ]),
      expirationYear: this.readId(src, ['expiration_year', 'expirationYear']),
      holderName: this.readId(src, ['holder_name', 'holderName']),
    };
  }

  private readId(payload: unknown, keys: string[]): string {
    const root = this.asRecord(payload);
    for (const key of keys) {
      const value = root[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    if (root.data && typeof root.data === 'object') {
      return this.readId(root.data, keys);
    }
    return '';
  }

  private asRecord(value: unknown): Record<string, unknown> {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return {};
  }
}
