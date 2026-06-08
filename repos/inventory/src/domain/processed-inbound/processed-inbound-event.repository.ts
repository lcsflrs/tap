export abstract class ProcessedInboundEventRepository {
  abstract tryMarkProcessed(
    eventId: string,
    eventType: string,
  ): Promise<boolean>;
}
