import { Transactional } from '@nestjs-cls/transactional';
import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { INVENTORY_RESERVED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { ProcessedInboundEventRepository } from '@tap/kernel/domain';
import { OrderRepository } from 'src/domain/repositories/order.repository';
import { DomainEventPublisher } from '@tap/kernel/application';
import { skipDuplicateInbound } from '../inbound-dedupe';
import { SagaStepResult } from '../saga-step-result';

const PRODUCER = 'order-service';

export class AdvanceSagaOnInventoryReservedCommand implements ICommand {
  constructor(
    public readonly orderId: string,
    public readonly correlationId: string,
    public readonly causationId?: string,
    public readonly inboundEventId?: string,
  ) {}
}

@CommandHandler(AdvanceSagaOnInventoryReservedCommand)
export class AdvanceSagaOnInventoryReservedHandler implements ICommandHandler<
  AdvanceSagaOnInventoryReservedCommand,
  SagaStepResult
> {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly domainEventPublisher: DomainEventPublisher,
    private readonly processedInbound: ProcessedInboundEventRepository,
  ) {}

  @Transactional()
  async execute(
    command: AdvanceSagaOnInventoryReservedCommand,
  ): Promise<SagaStepResult> {
    const duplicate = await skipDuplicateInbound(
      this.processedInbound,
      command.orderId,
      command.correlationId,
      command.inboundEventId,
      INVENTORY_RESERVED_ROUTING_KEY,
    );
    if (duplicate) return duplicate;

    const order = await this.orderRepository.findById(new Id(command.orderId));
    if (!order) {
      throw new NotFoundException(`Order ${command.orderId} not found`);
    }

    order.onInventoryReserved();
    await this.orderRepository.update(order);

    const { correlationId, publishedCount } =
      await this.domainEventPublisher.publishFrom(order, {
        producer: PRODUCER,
        correlationId: command.correlationId,
        causationId: command.causationId,
      });

    return { orderId: command.orderId, correlationId, publishedCount };
  }
}
