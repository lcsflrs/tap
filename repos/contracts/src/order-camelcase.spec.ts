import { describe, expect, test } from 'bun:test';
import type { CreatedOrderResponse } from './order/v1';

describe('@tap/contracts generated types', () => {
  test('CreatedOrderResponse uses camelCase fields matching proto-loader keepCase: false', () => {
    const response: CreatedOrderResponse = {
      id: 'order-1',
      status: 'PROCESSING' as CreatedOrderResponse['status'],
      totalInCents: 1000,
      correlationId: 'corr-1',
    };

    expect(response.totalInCents).toBe(1000);
    expect(response.correlationId).toBe('corr-1');
    expect('total_in_cents' in response).toBe(false);
    expect('correlation_id' in response).toBe(false);
  });
});
