export type ShopProductRef = {
  id: string;
  name: string;
  shopId: number;
  priceInCents: number;
};

export type OrderCreatedItemPayload = {
  shopProduct: ShopProductRef;
  quantity: number;
  productPriceInCents: number;
};

/** Payload canônico do evento `order.created` (stream + envelope na outbox). */
export type OrderCreatedPayload = {
  orderId: string;
  customerId: number;
  shopId: number;
  installments: number;
  status: string;
  items: OrderCreatedItemPayload[];
  totalInCents: number;
  createdAt: string;
};
