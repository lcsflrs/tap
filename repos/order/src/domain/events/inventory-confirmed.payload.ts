/** Payload inbound `inventory.confirmed`. */
export type InventoryConfirmedPayload = {
  reservationId: string;
  orderId: string;
  confirmedAt: string;
};
