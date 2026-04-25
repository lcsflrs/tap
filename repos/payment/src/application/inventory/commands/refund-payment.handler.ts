import { Transactional } from '@nestjs-cls/transactional';
import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from 'src/domain/@shared/id';
import { PaymentRepository } from 'src/domain/repositories/payment.repository';
import { DomainEventPublisher } from '../../@shared/domain-event.publisher';

const PRODUCER = 'payment-service';

export interface RefundPaymentResult {
  paymentId: string;
  correlationId: string;
}

/**
 * Comando emitido pelo consumer de `inventory.failed`. Estorna o pagamento
 * aprovado como compensação de saga e emite `payment.refunded` via outbox.
 */
export class RefundPaymentCommand implements ICommand {
  constructor(
    public readonly orderId: string,
    public readonly reason: string,
    public readonly correlationId: string,
    public readonly causationId?: string,
  ) {}
}

@CommandHandler(RefundPaymentCommand)
export class RefundPaymentHandler implements ICommandHandler<
  RefundPaymentCommand,
  RefundPaymentResult
> {
  constructor(
    private readonly paymentRepository: PaymentRepository,
    private readonly domainEventPublisher: DomainEventPublisher,
  ) {}

  @Transactional()
  async execute(command: RefundPaymentCommand): Promise<RefundPaymentResult> {
    const payment = await this.paymentRepository.findByOrderId(
      new Id(command.orderId),
    );
    if (!payment) {
      throw new NotFoundException(
        `Payment not found for order ${command.orderId}`,
      );
    }

    payment.refund(command.reason); // idempotente: se já REFUNDED, não adiciona eventos

    await this.paymentRepository.update(payment);

    const { correlationId } = await this.domainEventPublisher.publishFrom(
      payment,
      {
        producer: PRODUCER,
        correlationId: command.correlationId,
        causationId: command.causationId,
      },
    );

    return { paymentId: payment.id.toJSON(), correlationId };
  }
}
