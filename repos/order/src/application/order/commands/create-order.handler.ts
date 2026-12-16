import { Transactional } from '@nestjs-cls/transactional';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { OrderRepository } from 'src/domain/repositories/order.repository';
import { OrderStatus } from 'src/domain/model/order-status.enum';
import { DomainEventPublisher } from '@tap/kernel/application';
import { CreateOrderInput } from '../dto/create-order.input';
import { buildOrderFromCreateInput } from '../factories/create-order.factory';

const PRODUCER = 'order-service';

export interface CreatedOrderResult {
  id: string;
  status: OrderStatus;
  totalInCents: number;
  correlationId: string;
}

export class CreateOrderCommand implements ICommand {
  constructor(public readonly payload: CreateOrderInput) {}
}

@CommandHandler(CreateOrderCommand)
export class CreateOrderHandler implements ICommandHandler<
  CreateOrderCommand,
  CreatedOrderResult
> {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly domainEventPublisher: DomainEventPublisher,
  ) {}

  @Transactional()
  async execute(command: CreateOrderCommand): Promise<CreatedOrderResult> {
    const order = buildOrderFromCreateInput(command.payload);
    await this.orderRepository.save(order);

    const { correlationId } = await this.domainEventPublisher.publishFrom(
      order,
      { producer: PRODUCER },
    );

    const snapshot = order.toJSON();
    return {
      id: snapshot.id,
      status: snapshot.status as OrderStatus,
      totalInCents: snapshot.totalInCents,
      correlationId,
    };
  }
}
