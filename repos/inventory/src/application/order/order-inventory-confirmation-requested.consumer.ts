import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { SagaCommandPayload } from 'src/domain/events/saga-command.payload';
import { ORDER_INVENTORY_CONFIRMATION_REQUESTED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../@shared/domain-event.envelope';
import { ConfirmInventoryCommand } from '../inventory/commands/confirm-inventory.handler';

const QUEUE = 'inventory.order.inventory-confirmation-requested';

@Injectable()
export class OrderInventoryConfirmationRequestedConsumer implements OnModuleInit {
  private readonly logger = new Logger(
    OrderInventoryConfirmationRequestedConsumer.name,
  );

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [ORDER_INVENTORY_CONFIRMATION_REQUESTED_ROUTING_KEY],
      async (msg) => {
        const envelope = parseDomainEventEnvelope<SagaCommandPayload>(msg);
        if (
          !envelope ||
          envelope.eventType !==
            ORDER_INVENTORY_CONFIRMATION_REQUESTED_ROUTING_KEY
        ) {
          this.logger.warn(
            'Invalid order.inventory-confirmation-requested envelope; dropping',
          );
          return;
        }
        await this.commandBus.execute(
          new ConfirmInventoryCommand(
            envelope.payload.orderId,
            envelope.correlationId,
            envelope.eventId,
            envelope.eventId,
          ),
        );
      },
    );
  }
}
