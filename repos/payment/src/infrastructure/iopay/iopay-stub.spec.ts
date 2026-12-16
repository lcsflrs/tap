import { describe, expect, it } from 'bun:test';
import { isIopayStubEnabled } from './iopay-stub';

describe('isIopayStubEnabled', () => {
  it('nunca liga em production', () => {
    expect(
      isIopayStubEnabled({ NODE_ENV: 'production', IOPAY_STUB: 'true' }),
    ).toBe(false);
  });

  it('respeita IOPAY_STUB explícito fora de production', () => {
    expect(
      isIopayStubEnabled({ NODE_ENV: 'development', IOPAY_STUB: 'true' }),
    ).toBe(true);
    expect(
      isIopayStubEnabled({ NODE_ENV: 'development', IOPAY_STUB: 'false' }),
    ).toBe(false);
  });

  it('fica desligado por padrão em test', () => {
    expect(isIopayStubEnabled({ NODE_ENV: 'test' })).toBe(false);
  });

  it('fica ligado por padrão em development', () => {
    expect(isIopayStubEnabled({ NODE_ENV: 'development' })).toBe(true);
  });
});
