import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { InventoryReservedPayload } from 'src/domain/events/inventory-reserved.payload';
import { INVENTORY_RESERVED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../@shared/domain-event.envelope';
import { ConfirmPaymentCommand } from './commands/confirm-payment.handler';

const QUEUE = 'payment.inventory.reserved';

/**
 * Consumer fino: valida o envelope `inventory.reserved`, extrai o `orderId`
 * e dispara um comando CQRS. Toda a lógica transacional (confirmar pagamento
 * + emitir `payment.confirmed` via outbox) vive no `ConfirmPaymentHandler`.
 */
@Injectable()
export class InventoryReservedConsumer implements OnModuleInit {
  private readonly logger = new Logger(InventoryReservedConsumer.name);

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [INVENTORY_RESERVED_ROUTING_KEY],
      async (msg) => {
        const envelope = parseDomainEventEnvelope<InventoryReservedPayload>(msg);

        if (
          !envelope ||
          envelope.eventType !== INVENTORY_RESERVED_ROUTING_KEY
        ) {
          this.logger.warn('Invalid inventory.reserved envelope; dropping');
          return;
        }
        await this.commandBus.execute(
          new ConfirmPaymentCommand(
            envelope.payload.orderId,
            envelope.correlationId,
            envelope.eventId,
          ),
        );
      },
    );
  }
}
