import { Injectable, Logger } from '@nestjs/common';
import { DomainEvent } from '../../domain/events/domain-event';
import { DomainEventStore } from '../../domain/events/domain-event.store';
import { Outbox } from '../../domain/outbox/outbox';
import {
  buildDomainEventEnvelope,
  defaultEventMetadata,
  EventMetadata,
  newCorrelationId,
} from './domain-event.envelope';

/**
 * Qualquer fonte capaz de entregar (e limpar) seus eventos de domínio
 * pendentes. Agregados que estendem o `AggregateRoot` do `@nestjs/cqrs`
 * e expõem um `pullDomainEvents()` satisfazem essa interface de forma natural.
 */
export interface DomainEventSource {
  pullDomainEvents(): DomainEvent[];
}

export interface PublishContext {
  producer: string;
  /** Se omitido, gera um novo correlationId. */
  correlationId?: string;
  causationId?: string;
  metadata?: EventMetadata;
}

export interface PublishResult {
  correlationId: string;
  publishedCount: number;
}

/**
 * Encapsula o concern cross-cutting de "publicar eventos de domínio":
 *   1. calcular a próxima versão do agregado no stream;
 *   2. apendar no event store (auditoria/replay);
 *   3. montar o envelope de integração;
 *   4. enfileirar no outbox (atômico com o restante da transação).
 *
 * Deve ser chamado de dentro de um `@Transactional()` no command handler,
 * para que event store e outbox fiquem na mesma unidade de trabalho do save
 * do agregado.
 */
@Injectable()
export class DomainEventPublisher {
  private readonly logger = new Logger(DomainEventPublisher.name);

  constructor(
    private readonly eventStore: DomainEventStore,
    private readonly outbox: Outbox,
  ) {}

  async publishFrom(
    source: DomainEventSource,
    context: PublishContext,
  ): Promise<PublishResult> {
    return this.publish(source.pullDomainEvents(), context);
  }

  async publish(
    events: DomainEvent[],
    context: PublishContext,
  ): Promise<PublishResult> {
    const correlationId = context.correlationId ?? newCorrelationId();

    for (const event of events) {
      await this.persistAndEnqueue(event, { ...context, correlationId });
    }

    if (events.length > 0) {
      this.logger.log(
        `Published ${events.length} domain event(s) (correlationId=${correlationId})`,
      );
    }

    return { correlationId, publishedCount: events.length };
  }

  private async persistAndEnqueue(
    event: DomainEvent,
    context: Required<Pick<PublishContext, 'correlationId' | 'producer'>> &
      Pick<PublishContext, 'causationId' | 'metadata'>,
  ): Promise<void> {
    const payload = event.toPayload() as Record<string, unknown>;
    const aggregateVersion = await this.eventStore.nextVersion(
      event.aggregateType,
      event.aggregateId,
    );

    await this.eventStore.append({
      eventId: event.eventId,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      aggregateVersion,
      eventType: event.eventType,
      eventVersion: event.eventVersion,
      payload,
      occurredAt: event.occurredAt,
    });

    const envelope = buildDomainEventEnvelope({
      eventId: event.eventId,
      eventType: event.eventType,
      eventVersion: event.eventVersion,
      occurredAt: event.occurredAt,
      producer: context.producer,
      correlationId: context.correlationId,
      causationId: context.causationId,
      payload,
      metadata: context.metadata ?? defaultEventMetadata(),
    });

    await this.outbox.enqueue({
      domainEventId: event.eventId,
      routingKey: event.eventType,
      envelope: envelope as unknown as Record<string, unknown>,
      correlationId: context.correlationId,
      causationId: context.causationId,
    });
  }
}
