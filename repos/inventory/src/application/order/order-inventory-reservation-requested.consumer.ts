import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { SagaCommandPayload } from 'src/domain/events/saga-command.payload';
import { ORDER_INVENTORY_RESERVATION_REQUESTED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../@shared/domain-event.envelope';
import {
  ReserveInventoryCommand,
  ReserveInventoryItem,
} from '../inventory/commands/reserve-inventory.handler';

const QUEUE = 'inventory.order.inventory-reservation-requested';

@Injectable()
export class OrderInventoryReservationRequestedConsumer implements OnModuleInit {
  private readonly logger = new Logger(
    OrderInventoryReservationRequestedConsumer.name,
  );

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
          envelope.eventType !== ORDER_INVENTORY_RESERVATION_REQUESTED_ROUTING_KEY
        ) {
          this.logger.warn(
            'Invalid order.inventory-reservation-requested envelope; dropping',
          );
          return;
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
