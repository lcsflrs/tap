import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { OrderCreatedPayload } from 'src/domain/events/order-created.payload';
import { ORDER_CREATED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../@shared/domain-event.envelope';
import {
  ReserveInventoryCommand,
  ReserveInventoryItem,
} from '../inventory/commands/reserve-inventory.handler';

const QUEUE = 'inventory.order.created';

/**
 * Consumer fino: valida o envelope `order.created`, extrai dados de domínio
 * e dispara um comando CQRS. Toda a lógica transacional (reservar + emitir
 * eventos via outbox) vive no `ReserveInventoryHandler`.
 */
@Injectable()
export class OrderCreatedConsumer implements OnModuleInit {
  private readonly logger = new Logger(OrderCreatedConsumer.name);

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [ORDER_CREATED_ROUTING_KEY],
      async (msg) => {
        const envelope = parseDomainEventEnvelope<OrderCreatedPayload>(msg);
        if (!envelope || envelope.eventType !== ORDER_CREATED_ROUTING_KEY) {
          this.logger.warn('Invalid order.created envelope; dropping');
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
          ),
        );
      },
    );
  }
}
