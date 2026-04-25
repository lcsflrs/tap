/** Payload canônico do evento `payment.confirmed` (stream + envelope na outbox). */
export type PaymentConfirmedPayload = {
  paymentId: string;
  orderId: string;
  confirmedAt: string;
};
