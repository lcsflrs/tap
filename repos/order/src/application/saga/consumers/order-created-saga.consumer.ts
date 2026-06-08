import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { OrderCreatedPayload } from 'src/domain/events/order-created.payload';
import { ORDER_CREATED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../../@shared/domain-event.envelope';
import { StartOrderSagaCommand } from '../commands/start-order-saga.handler';

const QUEUE = 'order.saga.order.created';

@Injectable()
export class OrderCreatedSagaConsumer implements OnModuleInit {
  private readonly logger = new Logger(OrderCreatedSagaConsumer.name);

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
        await this.commandBus.execute(
          new StartOrderSagaCommand(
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
