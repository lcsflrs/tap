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
  /** UUID por tentativa de cadastro; repetir a chave devolve o mesmo pedido. */
  idempotencyKey?: string;
};

export type OrderStatus = "PROCESSING" | "COMPLETED" | "FAILED";

export type OrderFailurePhase = "INVENTORY" | "PAYMENT";

export type CreatedOrderDto = {
  id: string;
  status: OrderStatus;
  totalInCents: number;
  correlationId: string;
};

export type OrderDto = {
  id: string;
  status: OrderStatus;
  totalInCents: number;
  installments: number;
  failureReason?: string | null;
  failurePhase?: OrderFailurePhase | null;
};
