import { NotFoundException } from '@nestjs/common';
import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { OrderRepository } from 'src/domain/repositories/order.repository';
import { OrderModel } from '../dto/order.model';

export class OrderByIdQuery implements IQuery {
  constructor(public readonly id: string) {}
}

@QueryHandler(OrderByIdQuery)
export class OrderByIdHandler implements IQueryHandler<
  OrderByIdQuery,
  OrderModel
> {
  constructor(private readonly orderRepository: OrderRepository) {}

  async execute(query: OrderByIdQuery): Promise<OrderModel> {
    const order = await this.orderRepository.findById(new Id(query.id));
    if (!order) {
      throw new NotFoundException(`Order ${query.id} not found`);
    }
    const json = order.toJSON();
    return {
      id: json.id,
      status: json.status,
      totalInCents: json.totalInCents,
      installments: json.installments,
      failureReason: json.failureReason,
      failurePhase: json.failurePhase,
    };
  }
}
