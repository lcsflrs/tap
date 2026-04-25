import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaClient } from '../../../generated/prisma/client';
import { OutboxStatus } from '../../../generated/prisma/enums';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';

type PendingRow = {
  id: string;
  routingKey: string;
  envelope: unknown;
  attempts: number;
};

/**
 * Lê mensagens PENDING na tabela MessageOutbox e publica no exchange topic.
 *
 * Semântica assumida: at-least-once. Se a publicação no broker tiver sucesso
 * mas a actualização do estado em BD falhar, a mensagem será re-publicada no
 * próximo ciclo — espera-se que o consumidor deduplique por `eventId`.
 */
@Injectable()
export class OutboxWorkerService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(OutboxWorkerService.name);
  private readonly enabled =
    (process.env.OUTBOX_WORKER_ENABLED ?? 'true').toLowerCase() !== 'false';
  private readonly pollMs = parsePositiveInt(process.env.OUTBOX_POLL_MS, 1000);
  private readonly batchSize = parsePositiveInt(
    process.env.OUTBOX_BATCH_SIZE,
    50,
  );
  private readonly maxAttempts = parsePositiveInt(
    process.env.OUTBOX_MAX_ATTEMPTS,
    10,
  );
  private readonly shutdownDrainMs = parsePositiveInt(
    process.env.OUTBOX_SHUTDOWN_DRAIN_MS,
    5000,
  );
  // Backoff (em ms) do retry inline ao marcar PUBLISHED após o broker já ter
  // recebido a mensagem. Objectivo: tolerar flakes transitórios de BD sem
  // forçar o próximo ciclo a re-publicar (evitando duplicados no consumidor).
  private readonly postPublishBackoffMs = parsePostPublishBackoff(
    process.env.OUTBOX_POST_PUBLISH_BACKOFF_MS,
  );
  private interval: ReturnType<typeof setInterval> | undefined;
  private processing = false;
  private stopping = false;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly rabbitmq: RabbitmqService,
  ) {}

  onApplicationBootstrap() {
    if (!this.enabled) {
      this.logger.log('Outbox worker disabled (OUTBOX_WORKER_ENABLED=false)');
      return;
    }
    this.interval = setInterval(() => {
      void this.dispatchPending().catch((err: unknown) =>
        this.logger.error(
          'Outbox dispatch loop crashed',
          err instanceof Error ? err.stack : String(err),
        ),
      );
    }, this.pollMs);
    void this.dispatchPending();
  }

  async onModuleDestroy() {
    this.stopping = true;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = undefined;
    }
    // Aguarda a iteração em curso terminar antes de deixar o Nest fechar
    // RabbitMQ/Prisma por baixo. Reduz a janela de "publicou no broker mas
    // não conseguiu marcar PUBLISHED" no shutdown.
    const deadline = Date.now() + this.shutdownDrainMs;
    while (this.processing && Date.now() < deadline) {
      await delay(50);
    }
    if (this.processing) {
      this.logger.warn(
        `Outbox drain timeout (${this.shutdownDrainMs}ms); forcing shutdown`,
      );
    }
  }

  private async dispatchPending(): Promise<void> {
    if (!this.enabled || this.processing || this.stopping) return;
    this.processing = true;
    try {
      const rows = await this.prisma.messageOutbox.findMany({
        where: { status: OutboxStatus.PENDING },
        orderBy: { createdAt: 'asc' },
        take: this.batchSize,
        select: { id: true, routingKey: true, envelope: true, attempts: true },
      });
      for (const row of rows) {
        if (this.stopping) break;
        await this.dispatchOne(row);
      }
    } finally {
      this.processing = false;
    }
  }

  private async dispatchOne(row: PendingRow): Promise<void> {
    const envelope = row.envelope as Record<string, unknown>;

    // 1. Envio ao broker. Falha aqui é recuperável: a linha mantém-se PENDING
    //    (ou vai para FAILED quando excede max attempts) e tentamos de novo.
    try {
      await this.rabbitmq.publish(row.routingKey, envelope);
    } catch (err: unknown) {
      await this.recordPublishFailure(row, err);
      return;
    }

    // 2. Marcar como PUBLISHED. A mensagem já está no broker — se falharmos
    //    em persistir, o próximo ciclo vai re-publicar. Para evitar duplicados
    //    em flakes transitórios de BD, tentamos inline algumas vezes com
    //    backoff antes de desistir. Não mexer em `attempts`/`lastError`:
    //    isto não é falha de envio.
    await this.markPublishedWithRetry(row);
  }

  private async markPublishedWithRetry(row: PendingRow): Promise<void> {
    const publishedAt = new Date();
    const totalAttempts = this.postPublishBackoffMs.length + 1;
    let lastErr: unknown;
    for (let attempt = 0; attempt < totalAttempts; attempt++) {
      try {
        await this.prisma.messageOutbox.update({
          where: { id: row.id },
          data: {
            status: OutboxStatus.PUBLISHED,
            publishedAt,
            lastError: null,
          },
        });
        if (attempt > 0) {
          this.logger.warn(
            `Outbox ${row.id} marked PUBLISHED after ${attempt} retries`,
          );
        }
        return;
      } catch (err: unknown) {
        lastErr = err;
        const isLast = attempt === totalAttempts - 1;
        if (isLast || this.stopping) break;
        await delay(this.postPublishBackoffMs[attempt]);
      }
    }
    this.logger.error(
      `Outbox ${row.id} published to broker but DB update failed after ` +
        `${totalAttempts} attempts. Message will be re-published on next ` +
        `cycle; consumer must dedupe by eventId.`,
      lastErr instanceof Error ? lastErr.stack : String(lastErr),
    );
  }

  private async recordPublishFailure(
    row: PendingRow,
    err: unknown,
  ): Promise<void> {
    const message = err instanceof Error ? err.message : String(err);
    const attempts = row.attempts + 1;
    const failed = attempts >= this.maxAttempts;
    try {
      await this.prisma.messageOutbox.update({
        where: { id: row.id },
        data: {
          attempts,
          lastError: message,
          status: failed ? OutboxStatus.FAILED : OutboxStatus.PENDING,
        },
      });
    } catch (dbErr: unknown) {
      this.logger.error(
        `Outbox ${row.id} publish failed AND could not record failure in DB. ` +
          `Publish error: ${message}`,
        dbErr instanceof Error ? dbErr.stack : String(dbErr),
      );
      return;
    }
    if (failed) {
      this.logger.warn(
        `Outbox ${row.id} marked FAILED after ${attempts} attempts: ${message}`,
      );
    } else {
      this.logger.debug(
        `Outbox ${row.id} publish failed (attempt ${attempts}/${this.maxAttempts}): ${message}`,
      );
    }
  }
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

const DEFAULT_POST_PUBLISH_BACKOFF_MS = [100, 500, 2000] as const;

function parsePostPublishBackoff(raw: string | undefined): number[] {
  if (raw === undefined || raw === '') {
    return [...DEFAULT_POST_PUBLISH_BACKOFF_MS];
  }
  const parsed = raw
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((n) => Number.isFinite(n) && n >= 0)
    .map((n) => Math.floor(n));
  return parsed.length > 0 ? parsed : [...DEFAULT_POST_PUBLISH_BACKOFF_MS];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
