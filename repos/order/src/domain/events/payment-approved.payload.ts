/** Payload inbound `payment.approved`. */
export type PaymentApprovedPayload = {
  paymentId: string;
  orderId: string;
  totalInCents: number;
  installments: number;
  approvedAt: string;
};
