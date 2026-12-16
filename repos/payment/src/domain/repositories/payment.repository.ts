import { Id } from '@tap/kernel/domain';
import { Payment } from '../model/payment.aggregate';

export abstract class PaymentRepository {
  abstract save(payment: Payment): Promise<{ createdAt: Date }>;
  abstract update(payment: Payment): Promise<{ updatedAt: Date }>;
  abstract findByOrderId(orderId: Id): Promise<Payment | null>;
}
