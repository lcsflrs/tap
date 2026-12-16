import { describe, expect, it } from 'bun:test';
import { BadRequestException, HttpException } from '@nestjs/common';
import {
  cardAuthTtlSeconds,
  expectedCardAuthAmountCents,
} from '../card-auth.policy';
import { rejectFailedAuthentication } from './authenticate-card.handler';

describe('expectedCardAuthAmountCents', () => {
  it('é 100 centavos fora de production', () => {
    expect(expectedCardAuthAmountCents(undefined)).toBe(100);
    expect(expectedCardAuthAmountCents('development')).toBe(100);
    expect(expectedCardAuthAmountCents('test')).toBe(100);
  });

  it('não exige valor em production', () => {
    expect(expectedCardAuthAmountCents('production')).toBeNull();
  });
});

describe('cardAuthTtlSeconds', () => {
  it('usa 15 minutos por padrão', () => {
    expect(cardAuthTtlSeconds({})).toBe(900);
  });

  it('respeita CARD_AUTH_TTL_SECONDS positivo', () => {
    expect(cardAuthTtlSeconds({ CARD_AUTH_TTL_SECONDS: '600' })).toBe(600);
  });
});

describe('rejectFailedAuthentication', () => {
  it('não lança quando autenticou', () => {
    expect(() =>
      rejectFailedAuthentication({ status: 'authenticated', cards: [] }),
    ).not.toThrow();
  });

  it('lança invalid-amount como BadRequest com tentativas restantes', () => {
    try {
      rejectFailedAuthentication({
        status: 'invalid-amount',
        remainingAttempts: 2,
      });
      throw new Error('expected throw');
    } catch (err) {
      expect(err).toBeInstanceOf(BadRequestException);
      expect((err as BadRequestException).message).toContain(
        'remainingAttempts: 2',
      );
    }
  });

  it('lança blocked como 429', () => {
    try {
      rejectFailedAuthentication({ status: 'blocked' });
      throw new Error('expected throw');
    } catch (err) {
      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(429);
    }
  });
});
