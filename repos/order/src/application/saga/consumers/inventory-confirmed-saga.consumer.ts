import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { InventoryConfirmedPayload } from 'src/domain/events/inventory-confirmed.payload';
import { INVENTORY_CONFIRMED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../../@shared/domain-event.envelope';
import { CompleteOrderCommand } from '../commands/complete-order.handler';

const QUEUE = 'order.saga.inventory.confirmed';

@Injectable()
export class InventoryConfirmedSagaConsumer implements OnModuleInit {
  private readonly logger = new Logger(InventoryConfirmedSagaConsumer.name);

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [INVENTORY_CONFIRMED_ROUTING_KEY],
      async (msg) => {
        const envelope =
          parseDomainEventEnvelope<InventoryConfirmedPayload>(msg);
        if (
          !envelope ||
          envelope.eventType !== INVENTORY_CONFIRMED_ROUTING_KEY
        ) {
          this.logger.warn('Invalid inventory.confirmed envelope; dropping');
          return;
        }
        await this.commandBus.execute(
          new CompleteOrderCommand(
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
