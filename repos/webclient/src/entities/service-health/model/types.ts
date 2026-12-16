export type HealthDependencyDto = {
  name: string;
  status: string;
  details: string | null;
};

export type ServiceHealthDto = {
  service: string;
  url: string;
  reachable: boolean;
  status: string;
  dependencies: HealthDependencyDto[];
  uptimeSeconds: number | null;
  lastCheckedAt: string;
  lastError: string | null;
};

export type DomainEventDto = {
  eventId: string;
  routingKey: string;
  eventType: string;
  eventVersion: number;
  producer: string;
  correlationId: string;
  causationId: string | null;
  occurredAt: string;
  payloadJson: string;
  metadataJson: string | null;
  receivedAt: string;
};
