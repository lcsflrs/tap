import { PaymentStatus } from 'src/domain/model/payment-status.enum';
import { Payment } from 'src/domain/model/payment.aggregate';
import type { Prisma } from '../../../generated/prisma/client';
import type { PaymentStatus as PrismaPaymentStatus } from '../../../generated/prisma/enums';

export type PaymentPersistenceRow = Prisma.PaymentGetPayload<
  Record<string, never>
>;

export class PaymentMapper {
  static toPersistence(payment: Payment): Prisma.PaymentCreateInput {
    const json = payment.toJSON();
    return {
      id: json.id,
      orderId: json.orderId,
      totalInCents: json.totalInCents,
      installments: json.installments,
      status: json.status as PrismaPaymentStatus,
      failureReason: json.failureReason,
    };
  }

  static toUpdatePersistence(payment: Payment): Prisma.PaymentUpdateInput {
    const json = payment.toJSON();
    return {
      status: json.status as PrismaPaymentStatus,
      failureReason: json.failureReason,
    };
  }

  static toDomain(row: PaymentPersistenceRow): Payment {
    return Payment.fromJSON({
      id: row.id,
      orderId: row.orderId,
      totalInCents: row.totalInCents,
      installments: row.installments,
      status: row.status as PaymentStatus,
      failureReason: row.failureReason,
    });
  }
}
