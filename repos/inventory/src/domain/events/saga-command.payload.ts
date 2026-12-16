export type ShopProductRef = {
  id: string;
  name: string;
  shopId: number;
  priceInCents: number;
};

export type SagaCommandItemPayload = {
  shopProduct: ShopProductRef;
  quantity: number;
  productPriceInCents: number;
};

/** Payload inbound dos comandos `order.*-requested` emitidos pelo orquestrador. */
export type SagaCommandPayload = {
  orderId: string;
  customerId: number;
  shopId: number;
  installments: number;
  status: string;
  items: SagaCommandItemPayload[];
  totalInCents: number;
  createdAt: string;
};
