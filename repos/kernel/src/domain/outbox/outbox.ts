/**
 * Outbox transacional: garante "at-least-once" para a mensageria.
 *
 * O enqueue é feito na mesma transação da persistência do agregado e da
 * escrita do stream de eventos. Um worker separado, em fase posterior, lê
 * mensagens `PENDING` e publica no broker.
 */
export type EnqueueOutboxInput = {
  domainEventId: string | null;
  routingKey: string;
  envelope: Record<string, unknown>;
  correlationId: string;
  causationId?: string | null;
};

export abstract class Outbox {
  abstract enqueue(input: EnqueueOutboxInput): Promise<void>;
}
