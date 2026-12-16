/**
 * Sinaliza que uma mensagem nunca deve ser re-tentada: o corpo é
 * estruturalmente inválido (JSON malformado ou envelope fora do contrato
 * validado por `parseDomainEventEnvelope`). O `RabbitmqService` intercepta
 * este erro e manda a mensagem direto para a DLQ, sem passar pela cadeia
 * de retry — re-tentar algo malformado nunca produz um resultado diferente.
 */
export class PoisonMessageError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'PoisonMessageError';
    if (cause !== undefined) {
      Object.defineProperty(this, 'cause', {
        value: cause,
        enumerable: false,
      });
    }
  }
}
