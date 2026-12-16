import { AggregateRoot } from '@tap/kernel/domain';
import { Id } from '@tap/kernel/domain';
import { ToJSON } from '@tap/kernel/domain';
import { DefaultPaymentMethod } from './default-payment-method.enum';
import {
  CreateSavedCardInput,
  SavedCard,
  SavedCardSnapshot,
} from './saved-card';

export type WalletSnapshot = {
  id: string;
  customerId: number;
  providerCustomerId: string | null;
  defaultPaymentMethod: DefaultPaymentMethod | null;
  defaultCardId: string | null;
  cards: SavedCardSnapshot[];
};

export class Wallet extends AggregateRoot {
  constructor(
    id: Id,
    private readonly _customerId: number,
    private _providerCustomerId: string | null,
    private _defaultPaymentMethod: DefaultPaymentMethod | null,
    private _defaultCardId: Id | null,
    private readonly _cards: SavedCard[],
  ) {
    super(id);
  }

  static create(id: Id, customerId: number): Wallet {
    if (!Number.isInteger(customerId) || customerId <= 0) {
      throw new Error('customerId must be a positive integer');
    }
    return new Wallet(id, customerId, null, null, null, []);
  }

  static fromJSON(json: WalletSnapshot | ToJSON<Wallet>): Wallet {
    const snapshot = json as WalletSnapshot;
    return new Wallet(
      new Id(snapshot.id),
      snapshot.customerId,
      snapshot.providerCustomerId ?? null,
      snapshot.defaultPaymentMethod,
      snapshot.defaultCardId ? new Id(snapshot.defaultCardId) : null,
      snapshot.cards.map((card) => SavedCard.fromJSON(card)),
    );
  }

  addCard(input: CreateSavedCardInput): SavedCard {
    const provider = (input.provider ?? 'iopay').trim() || 'iopay';
    const existing = this._cards.find(
      (card) =>
        card.provider === provider &&
        card.providerCardId === input.providerCardId.trim(),
    );
    if (existing) {
      if (existing.blocked || existing.authenticationWindowClosed()) {
        existing.reRegister({ ...input, provider });
        return existing;
      }
      return existing;
    }

    const card = SavedCard.create({ ...input, provider });
    this._cards.push(card);
    return card;
  }

  setDefaultMethod(method: DefaultPaymentMethod, cardId?: string | null): void {
    if (method === DefaultPaymentMethod.BALANCE) {
      this._defaultPaymentMethod = DefaultPaymentMethod.BALANCE;
      this._defaultCardId = null;
      return;
    }

    if (method !== DefaultPaymentMethod.CARD) {
      throw new Error('unsupported payment method');
    }
    if (!cardId?.trim()) {
      throw new Error('cardId is required when default method is CARD');
    }
    const card = this.findCard(cardId);
    if (!card) {
      throw new Error('card does not belong to this wallet');
    }
    if (card.blocked || card.authenticationWindowClosed()) {
      throw new Error(
        card.blocked
          ? 'card authentication is blocked'
          : 'card authentication expired',
      );
    }
    this._defaultPaymentMethod = DefaultPaymentMethod.CARD;
    this._defaultCardId = card.id;
  }

  setProviderCustomerId(providerCustomerId: string): void {
    const id = providerCustomerId.trim();
    if (!id) {
      throw new Error('providerCustomerId is required');
    }
    this._providerCustomerId = id;
  }

  findCardByToken(cardToken: string): SavedCard | undefined {
    const token = cardToken.trim();
    if (!token) return undefined;
    return this._cards.find((card) => card.toJSON().cardToken === token);
  }

  authenticateCard(cardId: string): SavedCard {
    const card = this.findCard(cardId);
    if (!card) {
      throw new Error('card does not belong to this wallet');
    }
    card.markAuthenticated();
    return card;
  }

  recordFailedAuthentication(cardId: string): SavedCard {
    const card = this.findCard(cardId);
    if (!card) {
      throw new Error('card does not belong to this wallet');
    }
    card.recordFailedAuthentication();
    if (
      (card.blocked || card.authenticationWindowClosed()) &&
      this._defaultCardId?.equals(card.id)
    ) {
      this._defaultPaymentMethod = null;
      this._defaultCardId = null;
    }
    return card;
  }

  findCard(cardId: string): SavedCard | undefined {
    return this._cards.find((card) => card.id.toJSON() === cardId);
  }

  get customerId(): number {
    return this._customerId;
  }

  get providerCustomerId(): string | null {
    return this._providerCustomerId;
  }

  get defaultPaymentMethod(): DefaultPaymentMethod | null {
    return this._defaultPaymentMethod;
  }

  get defaultCardId(): string | null {
    return this._defaultCardId?.toJSON() ?? null;
  }

  get defaultCard(): SavedCard | null {
    const id = this._defaultCardId?.toJSON();
    if (!id) return null;
    const card = this.findCard(id);
    if (!card || card.blocked || card.authenticationWindowClosed()) {
      return null;
    }
    return card;
  }

  get cards(): SavedCard[] {
    return [...this._cards];
  }

  toJSON(): WalletSnapshot {
    return {
      id: this.id.toJSON(),
      customerId: this._customerId,
      providerCustomerId: this._providerCustomerId,
      defaultPaymentMethod: this._defaultPaymentMethod,
      defaultCardId: this._defaultCardId?.toJSON() ?? null,
      cards: this._cards.map((card) => card.toJSON()),
    };
  }
}
