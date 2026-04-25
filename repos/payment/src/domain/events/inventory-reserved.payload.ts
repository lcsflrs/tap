/** Payload canônico do evento `inventory.reserved` (recebido pelo consumer). */
export type InventoryReservedItemPayload = {
  productId: string;
  productName: string;
  quantity: number;
};

export type InventoryReservedPayload = {
  reservationId: string;
  orderId: string;
  items: InventoryReservedItemPayload[];
  reservedAt: string;
};
