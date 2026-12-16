import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { OrderCreatedPayload } from 'src/domain/events/order-created.payload';
import { ORDER_CREATED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import {
  PoisonMessageError,
  RabbitmqService,
} from '@tap/kernel/infrastructure';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import { StartOrderSagaCommand } from '../commands/start-order-saga.handler';

const QUEUE = 'order.saga.order.created';

@Injectable()
export class OrderCreatedSagaConsumer implements OnModuleInit {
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
          throw new PoisonMessageError('Invalid order.created envelope');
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
