import { Id } from '../@shared/id';
import { Order } from '../model/order.aggregate';

export abstract class OrderRepository {
  abstract save(order: Order): Promise<{ createdAt: Date }>;
  abstract findById(id: Id): Promise<Order | null>;
}
