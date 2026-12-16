import { gql } from "@apollo/client";

const SERVICE_HEALTH_FIELDS = gql`
  fragment ServiceHealthFields on ServiceHealth {
    service
    url
    reachable
    status
    uptimeSeconds
    lastCheckedAt
    lastError
    dependencies {
      name
      status
      details
    }
  }
`;

export const SERVICES_HEALTH_QUERY = gql`
  ${SERVICE_HEALTH_FIELDS}
  query ServicesHealth {
    servicesHealth {
      ...ServiceHealthFields
    }
  }
`;

export const SERVICE_HEALTH_CHANGED_SUBSCRIPTION = gql`
  ${SERVICE_HEALTH_FIELDS}
  subscription ServiceHealthChanged {
    serviceHealthChanged {
      ...ServiceHealthFields
    }
  }
`;

export const DOMAIN_EVENTS_SUBSCRIPTION = gql`
  subscription DomainEvents {
    domainEvents {
      eventId
      routingKey
      eventType
      eventVersion
      producer
      correlationId
      causationId
      occurredAt
      payloadJson
      metadataJson
      receivedAt
    }
  }
`;
