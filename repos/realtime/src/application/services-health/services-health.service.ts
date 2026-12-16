import { Injectable, Logger } from '@nestjs/common';
import { PubSub } from 'graphql-subscriptions';
import { HealthDependencyModel } from '../../@core/health.resolver';
import { ServiceHealthModel } from './dto/service-health.model';

export const SERVICES_HEALTH_TRIGGER = 'services.health';

/**
 * Resposta esperada da query `health` em qualquer serviço do tap-eda
 * (todos seguem o mesmo `HealthModel`/`HealthDependencyModel`).
 */
export type RemoteHealthResponse = {
  service: string;
  status: string;
  dependencies: Array<{
    name: string;
    status: string;
    details: string | null;
  }>;
  uptimeSeconds: number;
  checkedAt: string;
  dlqDepth: number | null;
};

/**
 * Owner do estado consolidado de health de cada serviço observado pelo
 * `realtime`. O poller (`HealthPollerService`) chama `update(...)` a cada
 * checagem e a subscription GraphQL lê via `snapshot()` / `asyncIterator()`.
 */
@Injectable()
export class ServicesHealthService {
  private readonly logger = new Logger(ServicesHealthService.name);
  private readonly pubsub = new PubSub();
  private readonly state = new Map<string, ServiceHealthModel>();

  /**
   * Registra/garante a presença de um serviço no estado mesmo antes do
   * primeiro poll, com `reachable=false`. Isso simplifica a UI: o cliente
   * já recebe o card "carregando/down" no primeiro `servicesHealth`.
   */
  registerTarget(service: string, url: string): void {
    if (this.state.has(service)) return;
    this.state.set(service, {
      service,
      url,
      reachable: false,
      status: 'unreachable',
      dependencies: [],
      uptimeSeconds: null,
      lastCheckedAt: new Date(),
      lastError: 'no poll yet',
      dlqDepth: null,
    });
  }

  recordSuccess(
    service: string,
    url: string,
    remote: RemoteHealthResponse,
  ): void {
    const next: ServiceHealthModel = {
      service,
      url,
      reachable: true,
      status: remote.status,
      dependencies: remote.dependencies.map<HealthDependencyModel>((d) => ({
        name: d.name,
        status: d.status,
        details: d.details,
      })),
      uptimeSeconds: remote.uptimeSeconds,
      lastCheckedAt: new Date(),
      lastError: null,
      dlqDepth: remote.dlqDepth,
    };
    this.commit(next);
  }

  recordFailure(service: string, url: string, error: unknown): void {
    const message =
      error instanceof Error ? error.message : String(error ?? 'unknown error');
    const next: ServiceHealthModel = {
      service,
      url,
      reachable: false,
      status: 'unreachable',
      dependencies: [],
      uptimeSeconds: null,
      lastCheckedAt: new Date(),
      lastError: message,
      dlqDepth: null,
    };
    this.commit(next);
  }

  /**
   * Caso especial para o próprio realtime: a info já está em memória, não
   * precisa de HTTP. O poller chama esse método no mesmo intervalo para
   * manter `lastCheckedAt` em movimento e o card do realtime sempre vivo.
   */
  recordSelf(
    service: string,
    url: string,
    snapshot: RemoteHealthResponse,
  ): void {
    this.recordSuccess(service, url, snapshot);
  }

  snapshot(): ServiceHealthModel[] {
    return Array.from(this.state.values()).sort((a, b) =>
      a.service.localeCompare(b.service),
    );
  }

  asyncIterator(): AsyncIterableIterator<{
    servicesHealth: ServiceHealthModel;
  }> {
    return this.pubsub.asyncIterableIterator<{
      servicesHealth: ServiceHealthModel;
    }>(SERVICES_HEALTH_TRIGGER);
  }

  private commit(next: ServiceHealthModel): void {
    this.state.set(next.service, next);
    void this.pubsub.publish(SERVICES_HEALTH_TRIGGER, {
      servicesHealth: next,
    });
    this.logger.debug(
      `health update [${next.service}] reachable=${next.reachable} status=${next.status}`,
    );
  }
}
