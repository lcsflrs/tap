/** Payload canônico do evento `payment.failed`. */
export type PaymentFailedPayload = {
  paymentId: string;
  orderId: string;
  reason: string;
  failedAt: string;
};
