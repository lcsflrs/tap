/**
 * Stream append-only de eventos de domínio (event store).
 *
 * Agnóstico de agregado: qualquer domínio (Order, Payment, Shipment, ...)
 * pode apendar seus eventos informando `aggregateType` + `aggregateId`.
 *
 * A unicidade por agregado é garantida via constraint
 * `(aggregateType, aggregateId, aggregateVersion)` na infraestrutura, e
 * `aggregateVersion` deve ser monotonicamente crescente por
 * `(aggregateType, aggregateId)`.
 *
 * Usado para auditoria / replay e como fonte da verdade dos eventos emitidos.
 */
export type AppendDomainEventInput = {
  /** Identificador do evento (UUID); reaproveitado depois no envelope outbox. */
  eventId: string;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  eventType: string;
  eventVersion: number;
  payload: Record<string, unknown>;
  occurredAt: Date;
};

export abstract class DomainEventStore {
  abstract append(input: AppendDomainEventInput): Promise<void>;
  /** Retorna a próxima versão disponível para o agregado informado. */
  abstract nextVersion(
    aggregateType: string,
    aggregateId: string,
  ): Promise<number>;
}
