import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { InventoryReservedPayload } from 'src/domain/events/inventory-reserved.payload';
import { INVENTORY_RESERVED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../../@shared/domain-event.envelope';
import { AdvanceSagaOnInventoryReservedCommand } from '../commands/advance-saga-on-inventory-reserved.handler';

const QUEUE = 'order.saga.inventory.reserved';

@Injectable()
export class InventoryReservedSagaConsumer implements OnModuleInit {
  private readonly logger = new Logger(InventoryReservedSagaConsumer.name);

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [INVENTORY_RESERVED_ROUTING_KEY],
      async (msg) => {
        const envelope =
          parseDomainEventEnvelope<InventoryReservedPayload>(msg);
        if (!envelope || envelope.eventType !== INVENTORY_RESERVED_ROUTING_KEY) {
          this.logger.warn('Invalid inventory.reserved envelope; dropping');
          return;
        }
        await this.commandBus.execute(
          new AdvanceSagaOnInventoryReservedCommand(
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
