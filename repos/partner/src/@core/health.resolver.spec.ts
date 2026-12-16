import { describe, expect, it, jest } from 'bun:test';
import { HealthResolver } from './health.resolver';

describe('HealthResolver', () => {
  it('retorna ok quando Postgres e RabbitMQ estão disponíveis', async () => {
    const rabbit = {
      isConnected: jest.fn().mockReturnValue(true),
      dlqDepth: jest.fn().mockResolvedValue(2),
    };
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ result: 1 }]),
    };
    const resolver = new HealthResolver(rabbit as never, prisma as never);

    const result = await resolver.health();

    expect(result.service).toBe('partner');
    expect(result.status).toBe('ok');
    expect(result.dependencies).toEqual([
      { name: 'rabbitmq', status: 'up', details: null },
      { name: 'postgres', status: 'up', details: null },
    ]);
    expect(result.dlqDepth).toBe(2);
  });

  it('retorna degraded e preserva o diagnóstico da dependência', async () => {
    const rabbit = {
      isConnected: jest.fn().mockReturnValue(false),
      dlqDepth: jest.fn().mockResolvedValue(null),
    };
    const prisma = {
      $queryRaw: jest.fn().mockRejectedValue(new Error('database unavailable')),
    };
    const resolver = new HealthResolver(rabbit as never, prisma as never);

    const result = await resolver.health();

    expect(result.status).toBe('degraded');
    expect(result.dependencies).toEqual([
      { name: 'rabbitmq', status: 'down', details: null },
      {
        name: 'postgres',
        status: 'down',
        details: 'database unavailable',
      },
    ]);
    expect(result.dlqDepth).toBeNull();
  });
});
