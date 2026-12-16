export abstract class ProcessedInboundEventRepository {
  /**
   * Marca o evento como processado na mesma transação do handler.
   * Retorna `false` se o `eventId` já foi visto (dedupe at-least-once).
   */
  abstract tryMarkProcessed(
    eventId: string,
    eventType: string,
  ): Promise<boolean>;
}
