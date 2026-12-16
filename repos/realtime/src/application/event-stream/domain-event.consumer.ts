import { randomUUID } from 'node:crypto';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import { RabbitmqService } from '@tap/kernel/infrastructure';
import { DomainEventModel } from './dto/domain-event.model';
import { EventStreamService } from './event-stream.service';

/**
 * Consumer único do `realtime`. Liga uma fila exclusiva por instância ao
 * exchange topic `tap-eda.events` com binding `#`, recebendo todo evento
 * publicado no sistema.
 *
 * Cada instância do serviço tem sua própria fila (nome com UUID) marcada
 * como `autoDelete: true`/`durable: false`: quando o processo cair o
 * RabbitMQ remove a fila — não queremos backlog, este serviço é "live".
 *
 * Ao receber, valida o envelope, monta o `DomainEventModel` (forma flat,
 * sem genéricos) e injeta no `EventStreamService`. Mensagens malformadas
 * são descartadas em silêncio (apenas warn).
 */
@Injectable()
export class DomainEventConsumer implements OnModuleInit {
  private readonly logger = new Logger(DomainEventConsumer.name);
  private readonly queueName = `realtime.events.${randomUUID()}`;

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly stream: EventStreamService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      this.queueName,
      ['#'],
      async (msg, routingKey) => {
        const envelope = parseDomainEventEnvelope(msg);
        if (!envelope) {
          this.logger.warn(
            `Invalid envelope on routingKey="${routingKey}"; dropping`,
          );
          return;
        }

        const event: DomainEventModel = {
          eventId: envelope.eventId,
          routingKey,
          eventType: envelope.eventType,
          eventVersion: envelope.eventVersion,
          producer: envelope.producer,
          correlationId: envelope.correlationId,
          causationId: envelope.causationId ?? null,
          occurredAt: new Date(envelope.occurredAt),
          payloadJson: JSON.stringify(envelope.payload),
          metadataJson: envelope.metadata
            ? JSON.stringify(envelope.metadata)
            : null,
          receivedAt: new Date(),
        };

        this.stream.publish(event);
      },
      // RabbitMQ 4+ não permite filas transient + non-exclusive; exclusive
      // garante auto-remoção ao desconectar (live fan-out por instância).
      // retryPolicy: false — fila efêmera de fan-out ao vivo; re-tentar não
      // tem valor (o cliente já se desconectou) e a fila não tem DLX.
      { exclusive: true, autoDelete: true, durable: false, retryPolicy: false },
    );
    this.logger.log(`Listening to "#" on queue "${this.queueName}"`);
  }
}
