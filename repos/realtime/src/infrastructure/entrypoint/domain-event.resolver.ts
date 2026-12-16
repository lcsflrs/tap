import { Args, Resolver, Subscription } from '@nestjs/graphql';
import { DomainEventModel } from '../../application/event-stream/dto/domain-event.model';
import { EventStreamService } from '../../application/event-stream/event-stream.service';

type DomainEventPayload = { domainEvents: DomainEventModel };
type DomainEventVariables = {
  correlationId?: string | null;
  eventTypes?: string[] | null;
  producers?: string[] | null;
};

/**
 * Subscription única do serviço: cada cliente abre `subscription domainEvents`
 * via WebSocket (`graphql-ws`) e passa filtros opcionais. O `filter` é
 * avaliado server-side pra cada cliente, antes de empurrar a mensagem.
 *
 * - `correlationId`: limita a um único fluxo (use o `correlationId` retornado
 *   pelo `createOrder` no api-gateway).
 * - `eventTypes`: subset de routing keys (ex.: `["order.created", "payment.approved"]`).
 * - `producers`: subset de serviços produtores (ex.: `["order", "payment"]`).
 *
 * Sem filtros, o cliente recebe **todo** evento do sistema (modo monitor).
 */
@Resolver()
export class DomainEventResolver {
  constructor(private readonly stream: EventStreamService) {}

  @Subscription(() => DomainEventModel, {
    description:
      'Stream em tempo real de eventos de domínio publicados por qualquer serviço',
    filter: (payload: DomainEventPayload, variables: DomainEventVariables) => {
      const evt = payload.domainEvents;

      if (
        variables.correlationId &&
        evt.correlationId !== variables.correlationId
      ) {
        return false;
      }
      if (
        variables.eventTypes &&
        variables.eventTypes.length > 0 &&
        !variables.eventTypes.includes(evt.eventType)
      ) {
        return false;
      }
      if (
        variables.producers &&
        variables.producers.length > 0 &&
        !variables.producers.includes(evt.producer)
      ) {
        return false;
      }
      return true;
    },
    resolve: (payload: DomainEventPayload) => payload.domainEvents,
  })
  domainEvents(
    @Args('correlationId', { nullable: true }) _correlationId?: string,
    @Args('eventTypes', { nullable: true, type: () => [String] })
    _eventTypes?: string[],
    @Args('producers', { nullable: true, type: () => [String] })
    _producers?: string[],
  ) {
    return this.stream.asyncIterator();
  }
}
