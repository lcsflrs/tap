import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { OrderCreatedPayload } from 'src/domain/events/order-created.payload';
import { ORDER_CREATED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { RabbitmqService } from 'src/infrastructure/rabbitmq/rabbitmq.service';
import { parseDomainEventEnvelope } from '../@shared/domain-event.envelope';
import { ApprovePaymentCommand } from '../payment/commands/approve-payment.handler';

const QUEUE = 'payment.order.created';

/**
 * Consumer fino: valida o envelope `order.created`, extrai dados de domínio
 * e dispara um comando CQRS. Toda a lógica transacional (aprovar + emitir
 * eventos via outbox) vive no `ApprovePaymentHandler`.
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
        await this.commandBus.execute(
          new ApprovePaymentCommand(
            envelope.payload.orderId,
            envelope.payload.totalInCents,
            envelope.payload.installments,
            envelope.correlationId,
            envelope.eventId,
          ),
        );
      },
    );
  }
}
