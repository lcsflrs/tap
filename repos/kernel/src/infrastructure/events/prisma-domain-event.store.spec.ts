import { TransactionHost } from "@nestjs-cls/transactional";
import { afterEach, describe, expect, it, jest } from "bun:test";
import { PrismaDomainEventStore } from "./prisma-domain-event.store";

describe("PrismaDomainEventStore", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("calcula a versão dentro do stream identificado por tipo e id", async () => {
    const findFirst = jest.fn().mockResolvedValue({ aggregateVersion: 4 });
    jest.spyOn(TransactionHost, "getInstance").mockReturnValue({
      tx: {
        partnerDomainEvent: {
          create: jest.fn(),
          findFirst,
        },
      },
    } as never);

    const store = new PrismaDomainEventStore("partnerDomainEvent");

    await expect(store.nextVersion("Bar", "shared-id")).resolves.toBe(5);
    expect(findFirst).toHaveBeenCalledWith({
      where: { aggregateType: "Bar", aggregateId: "shared-id" },
      orderBy: { aggregateVersion: "desc" },
      select: { aggregateVersion: true },
    });
  });
});
