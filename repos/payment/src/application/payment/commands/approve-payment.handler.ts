import { Transactional } from '@nestjs-cls/transactional';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { randomUUID } from 'node:crypto';
import { Cents } from 'src/domain/@shared/cents';
import { Id } from 'src/domain/@shared/id';
import { Payment } from 'src/domain/model/payment.aggregate';
import { PaymentRepository } from 'src/domain/repositories/payment.repository';
import { DomainEventPublisher } from '../../@shared/domain-event.publisher';

const PRODUCER = 'payment-service';

export interface ApprovePaymentResult {
  paymentId: string;
  status: string;
  correlationId: string;
}

/**
 * Comando emitido pelo consumer de `order.created`. Aprova o pagamento e
 * emite `payment.approved` (ou `payment.failed`) via outbox.
 */
export class ApprovePaymentCommand implements ICommand {
  constructor(
    public readonly orderId: string,
    public readonly totalInCents: number,
    public readonly installments: number,
    public readonly correlationId: string,
    public readonly causationId?: string,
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
  ) {}

  @Transactional()
  async execute(command: ApprovePaymentCommand): Promise<ApprovePaymentResult> {
    const paymentId = new Id(randomUUID());
    const orderId = new Id(command.orderId);
    const totalInCents = Cents.create(command.totalInCents);

    // Simulação de gateway: 80% aprovação, 20% recusa.
    // Substitua por integração real com antifraude/adquirente quando disponível.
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
