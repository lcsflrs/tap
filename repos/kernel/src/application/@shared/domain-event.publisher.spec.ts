import { describe, expect, it, jest } from "bun:test";
import { DomainEvent } from "../../domain/events/domain-event";
import { DomainEventStore } from "../../domain/events/domain-event.store";
import { Outbox } from "../../domain/outbox/outbox";
import { DomainEventPublisher } from "./domain-event.publisher";

class TestDomainEvent extends DomainEvent {
  get eventType(): string {
    return "test.occurred";
  }

  get eventVersion(): number {
    return 1;
  }

  get aggregateType(): string {
    return "Operation";
  }

  get aggregateId(): string {
    return "shared-id";
  }

  toPayload(): Record<string, unknown> {
    return { operationId: this.aggregateId };
  }
}

describe("DomainEventPublisher", () => {
  it("solicita a próxima versão pelo tipo e id do aggregate", async () => {
    const nextVersion = jest.fn().mockResolvedValue(1);
    const append = jest.fn().mockResolvedValue(undefined);
    const enqueue = jest.fn().mockResolvedValue(undefined);
    const eventStore = { nextVersion, append } as unknown as DomainEventStore;
    const outbox = { enqueue } as unknown as Outbox;
    const publisher = new DomainEventPublisher(eventStore, outbox);

    await publisher.publish([new TestDomainEvent()], {
      producer: "partner-service",
    });

    expect(nextVersion).toHaveBeenCalledWith("Operation", "shared-id");
    expect(append).toHaveBeenCalledWith(
      expect.objectContaining({
        aggregateType: "Operation",
        aggregateId: "shared-id",
        aggregateVersion: 1,
      }),
    );
    expect(enqueue).toHaveBeenCalledTimes(1);
  });
});
