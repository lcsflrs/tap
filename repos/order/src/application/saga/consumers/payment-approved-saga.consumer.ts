import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { PaymentApprovedPayload } from 'src/domain/events/payment-approved.payload';
import { PAYMENT_APPROVED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import {
  PoisonMessageError,
  RabbitmqService,
} from '@tap/kernel/infrastructure';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import { AdvanceSagaOnPaymentApprovedCommand } from '../commands/advance-saga-on-payment-approved.handler';

const QUEUE = 'order.saga.payment.approved';

@Injectable()
export class PaymentApprovedSagaConsumer implements OnModuleInit {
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
          throw new PoisonMessageError('Invalid payment.approved envelope');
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
      // Caminho sensível a latência: reagir ao pagamento rápido, sem
      // esperar minutos numa fila de retry lenta.
      { retryPolicy: 'fast' },
    );
  }
}
