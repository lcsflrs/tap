import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { SagaCommandPayload } from 'src/domain/events/saga-command.payload';
import { ORDER_INVENTORY_RELEASE_REQUESTED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../@shared/domain-event.envelope';
import { ReleaseInventoryCommand } from '../inventory/commands/release-inventory.handler';

const QUEUE = 'inventory.order.inventory-release-requested';

@Injectable()
export class OrderInventoryReleaseRequestedConsumer implements OnModuleInit {
  private readonly logger = new Logger(
    OrderInventoryReleaseRequestedConsumer.name,
  );

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [ORDER_INVENTORY_RELEASE_REQUESTED_ROUTING_KEY],
      async (msg) => {
        const envelope = parseDomainEventEnvelope<SagaCommandPayload>(msg);
        if (
          !envelope ||
          envelope.eventType !== ORDER_INVENTORY_RELEASE_REQUESTED_ROUTING_KEY
        ) {
          this.logger.warn(
            'Invalid order.inventory-release-requested envelope; dropping',
          );
          return;
        }
        await this.commandBus.execute(
          new ReleaseInventoryCommand(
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
