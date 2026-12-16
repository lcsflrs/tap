import { Transactional } from '@nestjs-cls/transactional';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { randomUUID } from 'node:crypto';
import { Cents } from '@tap/kernel/domain';
import { Id } from '@tap/kernel/domain';
import { ORDER_PAYMENT_REQUESTED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { Payment } from 'src/domain/model/payment.aggregate';
import { ProcessedInboundEventRepository } from '@tap/kernel/domain';
import { PaymentRepository } from 'src/domain/repositories/payment.repository';
import { DomainEventPublisher } from '@tap/kernel/application';

const PRODUCER = 'payment-service';

export interface ApprovePaymentResult {
  paymentId: string;
  status: string;
  correlationId: string;
}

/**
 * Comando emitido pelo consumer de `order.payment-requested`. Aprova o pagamento
 * e emite `payment.approved` (ou `payment.failed`) via outbox.
 */
export class ApprovePaymentCommand implements ICommand {
  constructor(
    public readonly orderId: string,
    public readonly totalInCents: number,
    public readonly installments: number,
    public readonly correlationId: string,
    public readonly causationId?: string,
    public readonly inboundEventId?: string,
  ) {}
}

@CommandHandler(ApprovePaymentCommand)
export class ApprovePaymentHandler implements ICommandHandler<
  ApprovePaymentCommand,
  ApprovePaymentResult
> {
  constructor(
    private readonly paymentRepository: PaymentRepository,
    private readonly domainEventPublisher: DomainEventPublisher,
    private readonly processedInbound: ProcessedInboundEventRepository,
  ) {}

  @Transactional()
  async execute(command: ApprovePaymentCommand): Promise<ApprovePaymentResult> {
    if (command.inboundEventId) {
      const isNew = await this.processedInbound.tryMarkProcessed(
        command.inboundEventId,
        ORDER_PAYMENT_REQUESTED_ROUTING_KEY,
      );
      if (!isNew) {
        const existing = await this.paymentRepository.findByOrderId(
          new Id(command.orderId),
        );
        return {
          paymentId: existing?.id.toJSON() ?? '',
          status: existing?.status ?? 'APPROVED',
          correlationId: command.correlationId,
        };
      }
    }

    const orderId = new Id(command.orderId);
    const existing = await this.paymentRepository.findByOrderId(orderId);
    if (existing) {
      return {
        paymentId: existing.id.toJSON(),
        status: existing.status,
        correlationId: command.correlationId,
      };
    }

    const paymentId = new Id(randomUUID());
    const totalInCents = Cents.create(command.totalInCents);

    const approved = Math.random() < 0.8;
    const payment = approved
      ? Payment.approveForOrder(
          paymentId,
          orderId,
          totalInCents,
          command.installments,
        )
      : Payment.failForOrder(
          paymentId,
          orderId,
          totalInCents,
          command.installments,
          'Payment declined by the gateway (simulated)',
        );

    await this.paymentRepository.save(payment);

    const { correlationId } = await this.domainEventPublisher.publishFrom(
      payment,
      {
        producer: PRODUCER,
        correlationId: command.correlationId,
        causationId: command.causationId,
      },
    );

    return {
      paymentId: paymentId.toJSON(),
      status: payment.status,
      correlationId,
    };
  }
}
