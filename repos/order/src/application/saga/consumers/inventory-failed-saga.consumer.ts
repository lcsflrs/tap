import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { InventoryFailedPayload } from 'src/domain/events/inventory-failed.payload';
import { INVENTORY_FAILED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import {
  PoisonMessageError,
  RabbitmqService,
} from '@tap/kernel/infrastructure';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import { FailOrderOnInventoryFailedCommand } from '../commands/fail-order-on-inventory-failed.handler';

const QUEUE = 'order.saga.inventory.failed';

@Injectable()
export class InventoryFailedSagaConsumer implements OnModuleInit {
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
          throw new PoisonMessageError('Invalid inventory.failed envelope');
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
