import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { PaymentFailedPayload } from 'src/domain/events/payment-failed.payload';
import { PAYMENT_FAILED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import {
  PoisonMessageError,
  RabbitmqService,
} from '@tap/kernel/infrastructure';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import { CompensateOnPaymentFailedCommand } from '../commands/compensate-on-payment-failed.handler';

const QUEUE = 'order.saga.payment.failed';

@Injectable()
export class PaymentFailedSagaConsumer implements OnModuleInit {
  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [PAYMENT_FAILED_ROUTING_KEY],
      async (msg) => {
        const envelope = parseDomainEventEnvelope<PaymentFailedPayload>(msg);
        if (!envelope || envelope.eventType !== PAYMENT_FAILED_ROUTING_KEY) {
          throw new PoisonMessageError('Invalid payment.failed envelope');
        }
        await this.commandBus.execute(
          new CompensateOnPaymentFailedCommand(
            envelope.payload.orderId,
            envelope.payload.reason,
            envelope.correlationId,
            envelope.eventId,
            envelope.eventId,
          ),
        );
      },
      // Caminho sensível a latência: mesma política do payment.approved.
      { retryPolicy: 'fast' },
    );
  }
}
