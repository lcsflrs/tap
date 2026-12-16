/** Payload canônico do evento `payment.approved` (stream + envelope na outbox). */
export type PaymentApprovedPayload = {
  paymentId: string;
  orderId: string;
  totalInCents: number;
  installments: number;
  approvedAt: string;
};
