/** Payload canônico do evento `payment.refunded` (stream + envelope na outbox). */
export type PaymentRefundedPayload = {
  paymentId: string;
  orderId: string;
  reason: string;
  refundedAt: string;
};
