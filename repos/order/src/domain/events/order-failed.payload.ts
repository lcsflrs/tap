/** Payload canônico do evento `order.failed`. */
export type OrderFailedPayload = {
  orderId: string;
  status: string;
  failureReason: string;
  failurePhase: string;
  totalInCents: number;
  failedAt: string;
};
