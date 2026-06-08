import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { PaymentApprovedPayload } from 'src/domain/events/payment-approved.payload';
import { PAYMENT_APPROVED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../../@shared/domain-event.envelope';
import { AdvanceSagaOnPaymentApprovedCommand } from '../commands/advance-saga-on-payment-approved.handler';

const QUEUE = 'order.saga.payment.approved';

@Injectable()
export class PaymentApprovedSagaConsumer implements OnModuleInit {
  private readonly logger = new Logger(PaymentApprovedSagaConsumer.name);

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [PAYMENT_APPROVED_ROUTING_KEY],
      async (msg) => {
        const envelope = parseDomainEventEnvelope<PaymentApprovedPayload>(msg);
        if (!envelope || envelope.eventType !== PAYMENT_APPROVED_ROUTING_KEY) {
          this.logger.warn('Invalid payment.approved envelope; dropping');
          return;
        }
        await this.commandBus.execute(
          new AdvanceSagaOnPaymentApprovedCommand(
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
