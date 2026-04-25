/** Payload canônico do evento `inventory.failed` (recebido pelo consumer). */
export type InventoryFailedPayload = {
  reservationId: string;
  orderId: string;
  reason: string;
  failedAt: string;
};
