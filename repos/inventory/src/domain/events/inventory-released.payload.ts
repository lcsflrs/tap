/** Payload canônico do evento `inventory.released`. */
export type InventoryReleasedPayload = {
  reservationId: string;
  orderId: string;
  reason?: string;
  releasedAt: string;
};
