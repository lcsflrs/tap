export type ShopProductForm = {
  id: string;
  name: string;
  shopId: number;
  priceInCents: number;
};

export type OrderItemForm = {
  shopProduct: ShopProductForm;
  quantity: number;
  productPriceInCents: number;
};

/** Payload validado do formulário, pronto para envio ao backend */
export type OrderFormPayload = {
  customerId: number;
  shopId: number;
  items: OrderItemForm[];
  installments: 1 | 2 | 3;
};

/** Espelha `CreateOrderInput` do schema GraphQL */
export type CreateOrderInput = {
  customerId: number;
  shopId: number;
  items: OrderItemForm[];
  installments: number;
};

export type CreatedOrderDto = {
  id: string;
  status: string;
  totalInCents: number;
};
