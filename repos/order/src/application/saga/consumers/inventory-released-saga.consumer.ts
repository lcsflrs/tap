import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { InventoryReleasedPayload } from 'src/domain/events/inventory-released.payload';
import { INVENTORY_RELEASED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import {
  PoisonMessageError,
  RabbitmqService,
} from '@tap/kernel/infrastructure';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import { MarkOrderFailedCommand } from '../commands/mark-order-failed.handler';

const QUEUE = 'order.saga.inventory.released';

@Injectable()
export class InventoryReleasedSagaConsumer implements OnModuleInit {
  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [INVENTORY_RELEASED_ROUTING_KEY],
      async (msg) => {
        const envelope =
          parseDomainEventEnvelope<InventoryReleasedPayload>(msg);
        if (
          !envelope ||
          envelope.eventType !== INVENTORY_RELEASED_ROUTING_KEY
        ) {
          throw new PoisonMessageError('Invalid inventory.released envelope');
        }
        await this.commandBus.execute(
          new MarkOrderFailedCommand(
            envelope.payload.orderId,
            envelope.correlationId,
            envelope.payload.reason,
            envelope.eventId,
            envelope.eventId,
          ),
        );
      },
    );
  }
}
