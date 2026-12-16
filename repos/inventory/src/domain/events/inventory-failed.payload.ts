/** Payload canônico do evento `inventory.failed`. */
export type InventoryFailedPayload = {
  reservationId: string;
  orderId: string;
  reason: string;
  failedAt: string;
};
