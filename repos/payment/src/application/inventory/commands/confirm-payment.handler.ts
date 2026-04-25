import { Transactional } from '@nestjs-cls/transactional';
import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from 'src/domain/@shared/id';
import { PaymentRepository } from 'src/domain/repositories/payment.repository';
import { DomainEventPublisher } from '../../@shared/domain-event.publisher';

const PRODUCER = 'payment-service';

export interface ConfirmPaymentResult {
  paymentId: string;
  correlationId: string;
}

/**
 * Comando emitido pelo consumer de `inventory.reserved`. Confirma (captura)
 * o pagamento pré-autorizado e emite `payment.confirmed` via outbox.
 */
export class ConfirmPaymentCommand implements ICommand {
  constructor(
    public readonly orderId: string,
    public readonly correlationId: string,
    public readonly causationId?: string,
  ) {}
}

@CommandHandler(ConfirmPaymentCommand)
export class ConfirmPaymentHandler implements ICommandHandler<
  ConfirmPaymentCommand,
  ConfirmPaymentResult
> {
  constructor(
    private readonly paymentRepository: PaymentRepository,
    private readonly domainEventPublisher: DomainEventPublisher,
  ) {}

  @Transactional()
  async execute(command: ConfirmPaymentCommand): Promise<ConfirmPaymentResult> {
    const payment = await this.paymentRepository.findByOrderId(
      new Id(command.orderId),
    );
    if (!payment) {
      throw new NotFoundException(
        `Payment not found for order ${command.orderId}`,
      );
    }

    payment.confirm(); // idempotente: se já CONFIRMED, não adiciona eventos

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
