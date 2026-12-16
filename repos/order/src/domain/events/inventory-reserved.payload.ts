export type InventoryReservedItemPayload = {
  productId: string;
  productName: string;
  quantity: number;
};

/** Payload inbound `inventory.reserved` (fato do participante). */
export type InventoryReservedPayload = {
  reservationId: string;
  orderId: string;
  items: InventoryReservedItemPayload[];
  reservedAt: string;
};
