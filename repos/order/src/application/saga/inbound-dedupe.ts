import { ProcessedInboundEventRepository } from 'src/domain/processed-inbound/processed-inbound-event.repository';
import { SagaStepResult } from './saga-step-result';

/** Retorna resultado vazio se o `eventId` inbound já foi processado (at-least-once). */
export async function skipDuplicateInbound(
  processedInbound: ProcessedInboundEventRepository,
  orderId: string,
  correlationId: string,
  inboundEventId: string | undefined,
  eventType: string,
): Promise<SagaStepResult | null> {
  if (!inboundEventId) return null;

  const isNew = await processedInbound.tryMarkProcessed(
    inboundEventId,
    eventType,
  );
  if (isNew) return null;

  return { orderId, correlationId, publishedCount: 0 };
}
