import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import type { SagaCommandPayload } from 'src/domain/events/saga-command.payload';
import { ORDER_PAYMENT_REQUESTED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import {
  PoisonMessageError,
  RabbitmqService,
} from '@tap/kernel/infrastructure';
import { parseDomainEventEnvelope } from '@tap/kernel/application';
import { ApprovePaymentCommand } from '../payment/commands/approve-payment.handler';

const QUEUE = 'payment.order.payment-requested';

@Injectable()
export class OrderPaymentRequestedConsumer implements OnModuleInit {
  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmq.subscribe(
      QUEUE,
      [ORDER_PAYMENT_REQUESTED_ROUTING_KEY],
      async (msg) => {
        const envelope = parseDomainEventEnvelope<SagaCommandPayload>(msg);
        if (
          !envelope ||
          envelope.eventType !== ORDER_PAYMENT_REQUESTED_ROUTING_KEY
        ) {
          throw new PoisonMessageError(
            'Invalid order.payment-requested envelope',
          );
        }
        await this.commandBus.execute(
          new ApprovePaymentCommand(
            envelope.payload.orderId,
            envelope.payload.totalInCents,
            envelope.payload.installments,
            envelope.correlationId,
            envelope.eventId,
            envelope.eventId,
          ),
        );
      },
      // Caminho sensível a latência: iniciar pagamento assim que o pedido
      // é criado é a experiência esperada pelo comprador.
      { retryPolicy: 'fast' },
    );
  }
}
