export type OutboxStatus = 'PENDING' | 'PUBLISHED' | 'FAILED';

export const OutboxStatusValues = {
  PENDING: 'PENDING' as const,
  PUBLISHED: 'PUBLISHED' as const,
  FAILED: 'FAILED' as const,
};

export type DomainEventDelegate = {
  create: (args: {
    data: {
      id: string;
      aggregateType: string;
      aggregateId: string;
      aggregateVersion: number;
      eventType: string;
      eventVersion: number;
      payload: unknown;
      occurredAt: Date;
    };
  }) => Promise<unknown>;
  findFirst: (args: {
    where: { aggregateType: string; aggregateId: string };
    orderBy: { aggregateVersion: 'desc' };
    select: { aggregateVersion: true };
  }) => Promise<{ aggregateVersion: number } | null>;
};

export type MessageOutboxDelegate = {
  create: (args: {
    data: {
      routingKey: string;
      envelope: unknown;
      correlationId: string;
      causationId: string | null;
      domainEvent?: { connect: { id: string } };
    };
  }) => Promise<unknown>;
  findMany: (args: {
    where: { status: OutboxStatus };
    orderBy: { createdAt: 'asc' };
    take: number;
    select: {
      id: true;
      routingKey: true;
      envelope: true;
      attempts: true;
    };
  }) => Promise<
    Array<{
      id: string;
      routingKey: string;
      envelope: unknown;
      attempts: number;
    }>
  >;
  update: (args: {
    where: { id: string };
    data: {
      status?: OutboxStatus;
      publishedAt?: Date;
      lastError?: string | null;
      attempts?: number;
    };
  }) => Promise<unknown>;
};

export type ProcessedInboundEventDelegate = {
  create: (args: {
    data: { eventId: string; eventType: string };
  }) => Promise<unknown>;
};

export type KernelPrismaTransaction = {
  messageOutbox: MessageOutboxDelegate;
  processedInboundEvent: ProcessedInboundEventDelegate;
  [key: string]: unknown;
};

export type KernelPrismaClient = {
  messageOutbox: MessageOutboxDelegate;
};
