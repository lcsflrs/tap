import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { SagaCommandPayload } from 'src/domain/events/saga-command.payload';
import { ORDER_INVENTORY_RESERVATION_REQUESTED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import {
  PoisonMessageError,
  RabbitmqService,
} from '@tap/kernel/infrastructure';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import {
  ReserveInventoryCommand,
  ReserveInventoryItem,
} from '../inventory/commands/reserve-inventory.handler';

const QUEUE = 'inventory.order.inventory-reservation-requested';

@Injectable()
export class OrderInventoryReservationRequestedConsumer implements OnModuleInit {
  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [ORDER_INVENTORY_RESERVATION_REQUESTED_ROUTING_KEY],
      async (msg) => {
        const envelope = parseDomainEventEnvelope<SagaCommandPayload>(msg);
        if (
          !envelope ||
          envelope.eventType !==
            ORDER_INVENTORY_RESERVATION_REQUESTED_ROUTING_KEY
        ) {
          throw new PoisonMessageError(
            'Invalid order.inventory-reservation-requested envelope',
          );
        }
        const items: ReserveInventoryItem[] = envelope.payload.items.map(
          (item) => ({
            productId: item.shopProduct.id,
            productName: item.shopProduct.name,
            quantity: item.quantity,
          }),
        );
        await this.commandBus.execute(
          new ReserveInventoryCommand(
            envelope.payload.orderId,
            items,
            envelope.correlationId,
            envelope.eventId,
            envelope.eventId,
          ),
        );
      },
    );
  }
}
