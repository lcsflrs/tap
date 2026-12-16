import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { SagaCommandPayload } from 'src/domain/events/saga-command.payload';
import { ORDER_INVENTORY_CONFIRMATION_REQUESTED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import {
  PoisonMessageError,
  RabbitmqService,
} from '@tap/kernel/infrastructure';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import { ConfirmInventoryCommand } from '../inventory/commands/confirm-inventory.handler';

const QUEUE = 'inventory.order.inventory-confirmation-requested';

@Injectable()
export class OrderInventoryConfirmationRequestedConsumer implements OnModuleInit {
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
          throw new PoisonMessageError(
            'Invalid order.inventory-confirmation-requested envelope',
          );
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
