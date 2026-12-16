import { randomUUID } from 'node:crypto';

/**
 * Fato de domínio ocorrido em um agregado.
 *
 * Mantém apenas informações de domínio (identificador de evento, quando
 * ocorreu, em qual agregado e qual é o payload serializável).
 * Metadados de integração (`correlationId`, `producer`, etc.) vivem no
 * envelope montado pela camada de aplicação ao publicar/enfileirar.
 */
export abstract class DomainEvent<TPayload extends object = object> {
  readonly eventId: string;
  readonly occurredAt: Date;

  constructor() {
    this.eventId = randomUUID();
    this.occurredAt = new Date();
  }

  abstract get eventType(): string;
  abstract get eventVersion(): number;
  abstract get aggregateType(): string;
  abstract get aggregateId(): string;
  abstract toPayload(): TPayload;
}
