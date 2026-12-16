/** Payload canônico do evento `order.completed`. */
export type OrderCompletedPayload = {
  orderId: string;
  status: string;
  totalInCents: number;
  completedAt: string;
};
