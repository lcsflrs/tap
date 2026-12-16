/** Payload canônico do evento `inventory.confirmed`. */
export type InventoryConfirmedPayload = {
  reservationId: string;
  orderId: string;
  confirmedAt: string;
};
