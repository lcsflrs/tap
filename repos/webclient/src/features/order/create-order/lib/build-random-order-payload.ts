import type { OrderFormPayload, OrderItemForm } from "@/entities/order/model/types";

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const SAMPLE_NAMES = [
  "Camiseta",
  "Caneca",
  "Boné",
  "Poster",
  "Livro",
  "Fone",
  "Mousepad",
  "Garrafa",
];

function mockProductId(index: number): string {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 9)}`;
  return `mock-${id}`;
}

export function buildRandomOrderPayload(): OrderFormPayload {
  const shopId = randInt(1, 20);
  const customerId = randInt(1, 9_999);
  const installments = [1, 2, 3][randInt(0, 2)] as 1 | 2 | 3;
  const itemCount = randInt(1, 3);

  const items: OrderItemForm[] = [];
  for (let i = 0; i < itemCount; i++) {
    const unitPriceInCents = randInt(999, 29_990);
    const name = `${SAMPLE_NAMES[randInt(0, SAMPLE_NAMES.length - 1)]} #${randInt(1, 99)}`;
    items.push({
      shopProduct: {
        id: mockProductId(i),
        name,
        shopId,
        priceInCents: unitPriceInCents,
      },
      quantity: randInt(1, 5),
      productPriceInCents: unitPriceInCents,
    });
  }

  return {
    customerId,
    shopId,
    items,
    installments,
  };
}
