import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { InventoryFailedPayload } from 'src/domain/events/inventory-failed.payload';
import { INVENTORY_FAILED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../@shared/domain-event.envelope';
import { RefundPaymentCommand } from './commands/refund-payment.handler';

const QUEUE = 'payment.inventory.failed';

/**
 * Consumer fino: valida o envelope `inventory.failed`, extrai o `orderId`
 * e dispara um comando CQRS. Toda a lógica transacional (estornar pagamento
 * + emitir `payment.refunded` via outbox) vive no `RefundPaymentHandler`.
 */
@Injectable()
export class InventoryFailedConsumer implements OnModuleInit {
  private readonly logger = new Logger(InventoryFailedConsumer.name);

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [INVENTORY_FAILED_ROUTING_KEY],
      async (msg) => {
        const envelope = parseDomainEventEnvelope<InventoryFailedPayload>(msg);
        if (!envelope || envelope.eventType !== INVENTORY_FAILED_ROUTING_KEY) {
          this.logger.warn('Invalid inventory.failed envelope; dropping');
          return;
        }
        await this.commandBus.execute(
          new RefundPaymentCommand(
            envelope.payload.orderId,
            envelope.payload.reason,
            envelope.correlationId,
            envelope.eventId,
          ),
        );
      },
    );
  }
}
