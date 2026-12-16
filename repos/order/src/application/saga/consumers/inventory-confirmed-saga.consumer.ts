import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { InventoryConfirmedPayload } from 'src/domain/events/inventory-confirmed.payload';
import { INVENTORY_CONFIRMED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import {
  PoisonMessageError,
  RabbitmqService,
} from '@tap/kernel/infrastructure';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import { CompleteOrderCommand } from '../commands/complete-order.handler';

const QUEUE = 'order.saga.inventory.confirmed';

@Injectable()
export class InventoryConfirmedSagaConsumer implements OnModuleInit {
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
          throw new PoisonMessageError('Invalid inventory.confirmed envelope');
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
