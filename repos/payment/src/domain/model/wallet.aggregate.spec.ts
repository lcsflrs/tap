import { describe, expect, it } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { DefaultPaymentMethod } from './default-payment-method.enum';
import { Wallet } from './wallet.aggregate';

function cardInput(overrides: Partial<Parameters<Wallet['addCard']>[0]> = {}) {
  return {
    providerCardId: 'iopay-card-1',
    cardToken: 'tok_abc',
    first4Digits: '4111',
    last4Digits: '1111',
    brand: 'visa',
    expirationMonth: '12',
    expirationYear: '30',
    holderName: 'TAP USER',
    ...overrides,
  };
}

describe('Wallet aggregate', () => {
  it('creates an empty wallet for a positive customerId', () => {
    const wallet = Wallet.create(Id.generate(), 42);
    expect(wallet.customerId).toBe(42);
    expect(wallet.cards).toHaveLength(0);
    expect(wallet.providerCustomerId).toBeNull();
    expect(wallet.defaultPaymentMethod).toBeNull();
  });

  it('rejects non-positive customerId', () => {
    expect(() => Wallet.create(Id.generate(), 0)).toThrow(
      'customerId must be a positive integer',
    );
  });

  it('adds a tokenized card', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    const card = wallet.addCard(cardInput());
    expect(wallet.cards).toHaveLength(1);
    expect(card.toJSON().last4Digits).toBe('1111');
    expect(card.toJSON().authenticated).toBe(false);
  });

  it('is idempotent for the same providerCardId', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    const first = wallet.addCard(cardInput());
    const second = wallet.addCard(cardInput({ cardToken: 'tok_other' }));
    expect(wallet.cards).toHaveLength(1);
    expect(second.id.equals(first.id)).toBe(true);
  });

  it('rejects a PAN-like token', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    expect(() =>
      wallet.addCard(cardInput({ cardToken: '4111111111111111' })),
    ).toThrow('cardToken must not be a raw PAN');
  });

  it('requires cardId when setting CARD as default', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    wallet.addCard(cardInput());
    expect(() => wallet.setDefaultMethod(DefaultPaymentMethod.CARD)).toThrow(
      'cardId is required when default method is CARD',
    );
  });

  it('rejects a default card that is not in the wallet', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    wallet.addCard(cardInput());
    expect(() =>
      wallet.setDefaultMethod(
        DefaultPaymentMethod.CARD,
        Id.generate().toJSON(),
      ),
    ).toThrow('card does not belong to this wallet');
  });

  it('sets CARD default and clears it on BALANCE', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    const card = wallet.addCard(cardInput());
    wallet.setDefaultMethod(DefaultPaymentMethod.CARD, card.id.toJSON());
    expect(wallet.defaultPaymentMethod).toBe(DefaultPaymentMethod.CARD);
    expect(wallet.defaultCardId).toBe(card.id.toJSON());

    wallet.setDefaultMethod(DefaultPaymentMethod.BALANCE);
    expect(wallet.defaultPaymentMethod).toBe(DefaultPaymentMethod.BALANCE);
    expect(wallet.defaultCardId).toBeNull();
  });

  it('stores the IOPay buyer id on the wallet', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    wallet.setProviderCustomerId('iopay-customer-1');
    expect(wallet.providerCustomerId).toBe('iopay-customer-1');
  });

  it('finds a card by tokenize token', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    const card = wallet.addCard(cardInput());
    expect(wallet.findCardByToken('tok_abc')?.id.equals(card.id)).toBe(true);
  });

  it('authenticates only a card that belongs to the wallet', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    const card = wallet.addCard(cardInput());
    expect(() => wallet.authenticateCard(Id.generate().toJSON())).toThrow(
      'card does not belong to this wallet',
    );
    const authenticated = wallet.authenticateCard(card.id.toJSON());
    expect(authenticated.authenticated).toBe(true);
  });

  it('blocks a card after 3 failed authentication attempts', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    const card = wallet.addCard(cardInput());
    wallet.setDefaultMethod(DefaultPaymentMethod.CARD, card.id.toJSON());

    wallet.recordFailedAuthentication(card.id.toJSON());
    wallet.recordFailedAuthentication(card.id.toJSON());
    expect(card.blocked).toBe(false);
    wallet.recordFailedAuthentication(card.id.toJSON());

    expect(card.blocked).toBe(true);
    expect(card.authenticationAttempts).toBe(3);
    expect(wallet.defaultCardId).toBeNull();
    expect(() => wallet.authenticateCard(card.id.toJSON())).toThrow(
      'card authentication is blocked',
    );
  });

  it('rejects authentication after the deadline', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    const card = wallet.addCard(
      cardInput({ authenticationExpiresAt: new Date(Date.now() - 1000) }),
    );
    expect(card.authenticationWindowClosed()).toBe(true);
    expect(() => wallet.authenticateCard(card.id.toJSON())).toThrow(
      'card authentication expired',
    );
  });

  it('re-registers an expired card with the same providerCardId', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    const card = wallet.addCard(
      cardInput({ authenticationExpiresAt: new Date(Date.now() - 1000) }),
    );
    const again = wallet.addCard(
      cardInput({
        cardToken: 'tok_after_expiry',
        authenticationExpiresAt: new Date(Date.now() + 60_000),
      }),
    );
    expect(again.id.equals(card.id)).toBe(true);
    expect(again.authenticationWindowClosed()).toBe(false);
    expect(again.toJSON().cardToken).toBe('tok_after_expiry');
  });

  it('re-registers a blocked card with the same providerCardId', () => {
    const wallet = Wallet.create(Id.generate(), 1);
    const card = wallet.addCard(cardInput());
    wallet.recordFailedAuthentication(card.id.toJSON());
    wallet.recordFailedAuthentication(card.id.toJSON());
    wallet.recordFailedAuthentication(card.id.toJSON());

    const again = wallet.addCard(
      cardInput({ cardToken: 'tok_new', last4Digits: '2222' }),
    );
    expect(again.id.equals(card.id)).toBe(true);
    expect(wallet.cards).toHaveLength(1);
    expect(again.blocked).toBe(false);
    expect(again.authenticationAttempts).toBe(0);
    expect(again.toJSON().cardToken).toBe('tok_new');
  });
});
