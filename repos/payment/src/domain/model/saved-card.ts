import { Entity } from '@tap/kernel/domain';
import { Id } from '@tap/kernel/domain';

export const CARD_AUTH_MAX_ATTEMPTS = 3;
export const DEFAULT_CARD_AUTH_TTL_SECONDS = 900;

export type SavedCardSnapshot = {
  id: string;
  provider: string;
  providerCardId: string;
  cardToken: string;
  first4Digits: string;
  last4Digits: string;
  brand: string;
  expirationMonth: string;
  expirationYear: string;
  holderName: string;
  authenticated: boolean;
  authenticationAttempts: number;
  blocked: boolean;
  authenticationExpiresAt: string | null;
};

export type CreateSavedCardInput = {
  id?: Id;
  provider?: string;
  providerCardId: string;
  cardToken: string;
  first4Digits: string;
  last4Digits: string;
  brand: string;
  expirationMonth: string;
  expirationYear: string;
  holderName: string;
  authenticated?: boolean;
  authenticationAttempts?: number;
  blocked?: boolean;
  authenticationExpiresAt?: Date | string | null;
};

const PAN_LIKE = /^\d{13,19}$/;

export class SavedCard implements Entity {
  constructor(
    readonly id: Id,
    private readonly _provider: string,
    private readonly _providerCardId: string,
    private _cardToken: string,
    private _first4Digits: string,
    private _last4Digits: string,
    private _brand: string,
    private _expirationMonth: string,
    private _expirationYear: string,
    private _holderName: string,
    private _authenticated: boolean,
    private _authenticationAttempts: number,
    private _blocked: boolean,
    private _authenticationExpiresAt: Date | null,
  ) {}

  static create(input: CreateSavedCardInput): SavedCard {
    const fields = validateCardFields(input);
    return new SavedCard(
      input.id ?? Id.generate(),
      fields.provider,
      fields.providerCardId,
      fields.cardToken,
      fields.first4Digits,
      fields.last4Digits,
      fields.brand,
      fields.expirationMonth,
      fields.expirationYear,
      fields.holderName,
      input.authenticated ?? false,
      input.authenticationAttempts ?? 0,
      input.blocked ?? false,
      resolveExpiresAt(input),
    );
  }

  static fromJSON(json: SavedCardSnapshot): SavedCard {
    return new SavedCard(
      new Id(json.id),
      json.provider,
      json.providerCardId,
      json.cardToken,
      json.first4Digits,
      json.last4Digits,
      json.brand,
      json.expirationMonth,
      json.expirationYear,
      json.holderName,
      json.authenticated,
      json.authenticationAttempts ?? 0,
      json.blocked ?? false,
      parseExpiresAt(json.authenticationExpiresAt),
    );
  }

  markAuthenticated(now: Date = new Date()): void {
    this.assertAuthenticationOpen(now);
    this._authenticated = true;
    this._authenticationAttempts = 0;
    this._authenticationExpiresAt = null;
  }

  recordFailedAuthentication(now: Date = new Date()): void {
    this.assertAuthenticationOpen(now);
    this._authenticationAttempts += 1;
    if (this._authenticationAttempts >= CARD_AUTH_MAX_ATTEMPTS) {
      this._blocked = true;
    }
  }

  reRegister(input: CreateSavedCardInput, now: Date = new Date()): void {
    if (!this._blocked && !this.authenticationWindowClosed(now)) {
      throw new Error('only a blocked or expired card can be re-registered');
    }
    const fields = validateCardFields(input);
    this._cardToken = fields.cardToken;
    this._first4Digits = fields.first4Digits;
    this._last4Digits = fields.last4Digits;
    this._brand = fields.brand;
    this._expirationMonth = fields.expirationMonth;
    this._expirationYear = fields.expirationYear;
    this._holderName = fields.holderName;
    this._authenticated = false;
    this._authenticationAttempts = 0;
    this._blocked = false;
    this._authenticationExpiresAt = resolveExpiresAt({
      ...input,
      authenticated: false,
    });
  }

  authenticationWindowClosed(now: Date = new Date()): boolean {
    if (this._blocked) return true;
    if (this._authenticated) return false;
    if (!this._authenticationExpiresAt) return false;
    return now.getTime() >= this._authenticationExpiresAt.getTime();
  }

  private assertAuthenticationOpen(now: Date): void {
    if (this._blocked) {
      throw new Error('card authentication is blocked');
    }
    if (this.authenticationWindowClosed(now)) {
      throw new Error('card authentication expired');
    }
  }

  get provider(): string {
    return this._provider;
  }

  get providerCardId(): string {
    return this._providerCardId;
  }

  get authenticated(): boolean {
    return this._authenticated;
  }

  get authenticationAttempts(): number {
    return this._authenticationAttempts;
  }

  get blocked(): boolean {
    return this._blocked;
  }

  get authenticationExpiresAt(): Date | null {
    return this._authenticationExpiresAt;
  }

  toJSON(): SavedCardSnapshot {
    return {
      id: this.id.toJSON(),
      provider: this._provider,
      providerCardId: this._providerCardId,
      cardToken: this._cardToken,
      first4Digits: this._first4Digits,
      last4Digits: this._last4Digits,
      brand: this._brand,
      expirationMonth: this._expirationMonth,
      expirationYear: this._expirationYear,
      holderName: this._holderName,
      authenticated: this._authenticated,
      authenticationAttempts: this._authenticationAttempts,
      blocked: this._blocked,
      authenticationExpiresAt: this._authenticationExpiresAt
        ? this._authenticationExpiresAt.toISOString()
        : null,
    };
  }
}

function parseExpiresAt(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function resolveExpiresAt(input: CreateSavedCardInput): Date | null {
  if (input.authenticated) return null;
  const parsed = parseExpiresAt(input.authenticationExpiresAt);
  if (parsed) return parsed;
  return new Date(Date.now() + DEFAULT_CARD_AUTH_TTL_SECONDS * 1000);
}

function validateCardFields(input: CreateSavedCardInput): {
  provider: string;
  providerCardId: string;
  cardToken: string;
  first4Digits: string;
  last4Digits: string;
  brand: string;
  expirationMonth: string;
  expirationYear: string;
  holderName: string;
} {
  const provider = (input.provider ?? 'iopay').trim() || 'iopay';
  const providerCardId = input.providerCardId.trim();
  const cardToken = input.cardToken.trim();
  const last4Digits = input.last4Digits.trim();
  const holderName = input.holderName.trim();
  const expirationMonth = input.expirationMonth.trim();
  const expirationYear = input.expirationYear.trim();

  if (!providerCardId) {
    throw new Error('providerCardId is required');
  }
  if (!cardToken) {
    throw new Error('cardToken is required');
  }
  if (PAN_LIKE.test(cardToken)) {
    throw new Error('cardToken must not be a raw PAN');
  }
  if (!/^\d{4}$/.test(last4Digits)) {
    throw new Error('last4Digits must be 4 digits');
  }
  if (!holderName) {
    throw new Error('holderName is required');
  }
  if (!/^(0[1-9]|1[0-2])$/.test(expirationMonth)) {
    throw new Error('expirationMonth must be MM');
  }
  if (!/^(\d{2}|\d{4})$/.test(expirationYear)) {
    throw new Error('expirationYear must be YY or YYYY');
  }

  return {
    provider,
    providerCardId,
    cardToken,
    first4Digits: input.first4Digits.trim(),
    last4Digits,
    brand: input.brand.trim(),
    expirationMonth,
    expirationYear,
    holderName,
  };
}
