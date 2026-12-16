/**
 * Topologia de retry e dead-letter compartilhada por todos os consumidores.
 *
 * Uma mensagem cujo handler lança erro transitório é republicada (não
 * nack'ada) numa fila de retry cujo TTL corresponde ao nível da tentativa.
 * Ao expirar, a fila de retry devolve a mensagem à fila de origem via
 * default exchange — por isso a publicação para o exchange de retry usa
 * como routing key o **nome da fila de origem**, não a routing key de
 * negócio original (essa é preservada em `HEADER_ORIGINAL_ROUTING_KEY`).
 *
 * Esgotadas as tentativas (ou mensagem poison), a mensagem vai para a DLX,
 * que tem uma única fila terminal (`DLQ_NAME`) ligada, sem TTL.
 */

export const DLX_NAME = 'tap-eda.dlx';
export const DLQ_NAME = 'tap-eda.dlq';

export const HEADER_ATTEMPT = 'x-tap-attempt';
export const HEADER_ORIGIN_QUEUE = 'x-tap-origin-queue';
export const HEADER_ORIGINAL_ROUTING_KEY = 'x-tap-original-routing-key';
export const HEADER_EVENT_ID = 'x-tap-event-id';
export const HEADER_EVENT_TYPE = 'x-tap-event-type';
export const HEADER_CORRELATION_ID = 'x-tap-correlation-id';
export const HEADER_ERROR = 'x-tap-error';
export const HEADER_DLQ_REASON = 'x-tap-dlq-reason';

export function retryExchangeName(delayMs: number): string {
  return `tap-eda.retry.${delayMs}ms`;
}

export function retryQueueName(delayMs: number): string {
  return retryExchangeName(delayMs);
}

export type RetryPolicyName = 'default' | 'fast';

export type RetryPolicy = {
  name: RetryPolicyName;
  delaysMs: number[];
};

const DEFAULT_DELAYS_MS = [5_000, 30_000, 300_000] as const;
const FAST_DELAYS_MS = [1_000, 5_000, 15_000] as const;

function isRetryEnabled(): boolean {
  return (process.env.CONSUMER_RETRY_ENABLED ?? 'true').toLowerCase() !== 'false';
}

function parseDelaysMs(
  raw: string | undefined,
  fallback: readonly number[],
): number[] {
  if (raw === undefined || raw.trim() === '') return [...fallback];
  const parsed = raw
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
    .map((n) => Math.floor(n));
  return parsed.length > 0 ? parsed : [...fallback];
}

/**
 * Resolve a política de retry pelo nome, lendo o escalonamento de TTLs via
 * env (`CONSUMER_RETRY_DELAYS_MS` / `CONSUMER_RETRY_DELAYS_MS_FAST`).
 *
 * `CONSUMER_RETRY_ENABLED=false` zera os delays de todas as políticas: a
 * primeira falha já esgota as tentativas e vai direto para a DLQ, sem
 * desligar a topologia (DLX/DLQ continuam existindo e recebendo mensagens).
 */
export function resolveRetryPolicy(name: RetryPolicyName): RetryPolicy {
  if (!isRetryEnabled()) return { name, delaysMs: [] };
  if (name === 'fast') {
    return {
      name,
      delaysMs: parseDelaysMs(
        process.env.CONSUMER_RETRY_DELAYS_MS_FAST,
        FAST_DELAYS_MS,
      ),
    };
  }
  return {
    name,
    delaysMs: parseDelaysMs(process.env.CONSUMER_RETRY_DELAYS_MS, DEFAULT_DELAYS_MS),
  };
}
