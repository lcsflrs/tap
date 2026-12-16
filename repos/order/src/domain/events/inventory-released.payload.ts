/** Payload inbound `inventory.released`. */
export type InventoryReleasedPayload = {
  reservationId: string;
  orderId: string;
  reason?: string;
  releasedAt: string;
};
