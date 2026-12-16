import { Id } from '@tap/kernel/domain';
import { Order } from '../model/order.aggregate';

/** Dados de criação que não pertencem ao agregado, só à deduplicação. */
export type OrderCreationMeta = {
  correlationId: string;
  idempotencyKey?: string;
  requestHash?: string;
};

export type IdempotentOrderLookup = {
  order: Order;
  correlationId: string | null;
  requestHash: string | null;
};

/**
 * Outro processo gravou o pedido entre a leitura e o update. É transitório:
 * o consumer re-tenta, relê o agregado e as guardas de `sagaStep` decidem.
 */
export class OrderConcurrencyError extends Error {
  constructor(orderId: string, expectedVersion: number) {
    super(
      `Order ${orderId} was modified concurrently (expected version ${expectedVersion})`,
    );
    this.name = 'OrderConcurrencyError';
  }
}

export abstract class OrderRepository {
  abstract save(
    order: Order,
    meta: OrderCreationMeta,
  ): Promise<{ createdAt: Date }>;
  /** Grava só se a versão persistida ainda for `order.version`; senão lança `OrderConcurrencyError`. */
  abstract update(order: Order): Promise<void>;
  abstract findById(id: Id): Promise<Order | null>;
  abstract findByIdempotencyKey(
    customerId: string,
    idempotencyKey: string,
  ): Promise<IdempotentOrderLookup | null>;
}
