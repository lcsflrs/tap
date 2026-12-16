import type { OrderCreatedItemPayload } from './order-created.payload';

/** Payload compartilhado pelos 4 comandos de integração emitidos pelo orquestrador. */
export type SagaCommandPayload = {
  orderId: string;
  customerId: number;
  shopId: number;
  installments: number;
  status: string;
  items: OrderCreatedItemPayload[];
  totalInCents: number;
  createdAt: string;
};
