export type InventoryReservedItemPayload = {
  productId: string;
  productName: string;
  quantity: number;
};

/** Payload canônico do evento `inventory.reserved` (stream + envelope na outbox). */
export type InventoryReservedPayload = {
  reservationId: string;
  orderId: string;
  items: InventoryReservedItemPayload[];
  reservedAt: string;
};
