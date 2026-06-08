import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { InventoryFailedPayload } from 'src/domain/events/inventory-failed.payload';
import { INVENTORY_FAILED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../../@shared/domain-event.envelope';
import { FailOrderOnInventoryFailedCommand } from '../commands/fail-order-on-inventory-failed.handler';

const QUEUE = 'order.saga.inventory.failed';

@Injectable()
export class InventoryFailedSagaConsumer implements OnModuleInit {
  private readonly logger = new Logger(InventoryFailedSagaConsumer.name);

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
          new FailOrderOnInventoryFailedCommand(
            envelope.payload.orderId,
            envelope.payload.reason,
            envelope.correlationId,
            envelope.eventId,
            envelope.eventId,
          ),
        );
      },
    );
  }
}
