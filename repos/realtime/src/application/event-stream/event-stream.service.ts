import { Injectable, Logger } from '@nestjs/common';
import { PubSub } from 'graphql-subscriptions';
import { DomainEventModel } from './dto/domain-event.model';

export const DOMAIN_EVENT_TRIGGER = 'domain.event';

/**
 * Camada de fan-out interna: o consumer do RabbitMQ chama `publish` e o
 * resolver de subscriptions chama `asyncIterator` para receber a stream.
 *
 * Implementação atual: PubSub em memória (`graphql-subscriptions`). Suficiente
 * para uma única instância do `realtime`. Para multi-instância trocar por
 * `graphql-redis-subscriptions` ou outro backend distribuído (sem mudar o
 * contrato deste serviço).
 */
@Injectable()
export class EventStreamService {
  private readonly logger = new Logger(EventStreamService.name);
  private readonly pubsub = new PubSub();

  publish(event: DomainEventModel): void {
    void this.pubsub.publish(DOMAIN_EVENT_TRIGGER, { domainEvents: event });
    this.logger.debug(
      `published [${event.routingKey}] eventId=${event.eventId} corr=${event.correlationId}`,
    );
  }

  asyncIterator(): AsyncIterableIterator<{ domainEvents: DomainEventModel }> {
    return this.pubsub.asyncIterableIterator<{
      domainEvents: DomainEventModel;
    }>(DOMAIN_EVENT_TRIGGER);
  }
}
