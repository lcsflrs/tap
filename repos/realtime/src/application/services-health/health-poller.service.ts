import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { RabbitmqService } from '@tap/kernel/infrastructure';
import {
  RemoteHealthResponse,
  ServicesHealthService,
} from './services-health.service';

const HEALTH_QUERY = `query Health {
  health {
    service
    status
    dependencies { name status details }
    uptimeSeconds
    checkedAt
    dlqDepth
  }
}`;

const SELF_SERVICE_NAME = 'realtime';

type Target = {
  service: string;
  url: string;
};

/**
 * Lê endpoints GraphQL `health` de cada serviço observado em intervalo
 * fixo (`HEALTH_POLL_MS`) e propaga o resultado ao `ServicesHealthService`.
 *
 * - Cada target tem seu próprio timer em `setInterval` para que uma falha
 *   ou lentidão em um serviço não atrase o poll dos outros.
 * - Para o próprio `realtime` o "poll" não usa HTTP: lê estado local
 *   (`RabbitmqService.isConnected`) e atualiza o snapshot do mesmo jeito
 *   que faria com um remoto.
 */
@Injectable()
export class HealthPollerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HealthPollerService.name);
  private readonly intervalMs = Number(process.env.HEALTH_POLL_MS ?? 3000);
  private readonly fetchTimeoutMs = Number(
    process.env.HEALTH_FETCH_TIMEOUT_MS ?? 1500,
  );
  private readonly timers: NodeJS.Timeout[] = [];

  constructor(
    private readonly state: ServicesHealthService,
    private readonly rabbit: RabbitmqService,
  ) {}

  onModuleInit(): void {
    const targets = this.resolveTargets();

    for (const t of targets) {
      this.state.registerTarget(t.service, t.url);
    }

    for (const t of targets) {
      const tick = (): void => {
        if (t.service === SELF_SERVICE_NAME) {
          void this.pollSelf(t);
        } else {
          void this.pollRemote(t);
        }
      };
      tick();
      this.timers.push(setInterval(tick, this.intervalMs));
    }

    this.logger.log(
      `Polling [${targets.map((t) => t.service).join(', ')}] every ${this.intervalMs}ms`,
    );
  }

  onModuleDestroy(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers.length = 0;
  }

  private resolveTargets(): Target[] {
    const env = (key: string, fallback: string) => process.env[key] ?? fallback;
    return [
      {
        service: 'api-gateway',
        url: env('API_GATEWAY_GRAPHQL_URL', 'http://localhost:4001/graphql'),
      },
      {
        service: 'order',
        url: env('ORDER_GRAPHQL_URL', 'http://localhost:4002/graphql'),
      },
      {
        service: 'payment',
        url: env('PAYMENT_GRAPHQL_URL', 'http://localhost:4003/graphql'),
      },
      {
        service: 'inventory',
        url: env('INVENTORY_GRAPHQL_URL', 'http://localhost:4004/graphql'),
      },
      {
        service: SELF_SERVICE_NAME,
        url: env('REALTIME_GRAPHQL_URL', 'http://localhost:4005/graphql'),
      },
    ];
  }

  private async pollSelf(t: Target): Promise<void> {
    const rabbitUp = this.rabbit.isConnected();
    const snapshot: RemoteHealthResponse = {
      service: SELF_SERVICE_NAME,
      status: rabbitUp ? 'ok' : 'degraded',
      dependencies: [
        {
          name: 'rabbitmq',
          status: rabbitUp ? 'up' : 'down',
          details: null,
        },
      ],
      uptimeSeconds: Math.floor(process.uptime()),
      checkedAt: new Date().toISOString(),
      dlqDepth: await this.rabbit.dlqDepth(),
    };
    this.state.recordSelf(t.service, t.url, snapshot);
  }

  private async pollRemote(t: Target): Promise<void> {
    try {
      const data = await this.fetchHealth(t.url);
      this.state.recordSuccess(t.service, t.url, data);
    } catch (err) {
      this.state.recordFailure(t.service, t.url, err);
    }
  }

  private async fetchHealth(url: string): Promise<RemoteHealthResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.fetchTimeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: HEALTH_QUERY }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const json = (await res.json()) as {
        data?: { health?: RemoteHealthResponse };
        errors?: Array<{ message: string }>;
      };
      if (json.errors && json.errors.length > 0) {
        throw new Error(json.errors.map((e) => e.message).join('; '));
      }
      const health = json.data?.health;
      if (!health) {
        throw new Error('response missing data.health');
      }
      return health;
    } finally {
      clearTimeout(timeout);
    }
  }
}
