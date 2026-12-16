CREATE SCHEMA IF NOT EXISTS "partner";

DO $$
BEGIN
  CREATE TYPE "partner"."OutboxStatus" AS ENUM (
    'PENDING',
    'PUBLISHED',
    'FAILED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE "partner"."PartnerDomainEvent" (
    "id"               TEXT NOT NULL,
    "aggregateType"    TEXT NOT NULL,
    "aggregateId"      TEXT NOT NULL,
    "aggregateVersion" INTEGER NOT NULL,
    "eventType"        TEXT NOT NULL,
    "eventVersion"     INTEGER NOT NULL DEFAULT 1,
    "payload"          JSONB NOT NULL,
    "occurredAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerDomainEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PartnerDomainEvent_stream_version_key"
  ON "partner"."PartnerDomainEvent"("aggregateType", "aggregateId", "aggregateVersion");
CREATE INDEX "PartnerDomainEvent_stream_occurredAt_idx"
  ON "partner"."PartnerDomainEvent"("aggregateType", "aggregateId", "occurredAt");
CREATE INDEX "PartnerDomainEvent_eventType_idx"
  ON "partner"."PartnerDomainEvent"("eventType");

CREATE TABLE "partner"."MessageOutbox" (
    "id"            TEXT NOT NULL,
    "domainEventId" TEXT,
    "routingKey"    TEXT NOT NULL,
    "envelope"      JSONB NOT NULL,
    "status"        "partner"."OutboxStatus" NOT NULL DEFAULT 'PENDING'::"partner"."OutboxStatus",
    "attempts"      INTEGER NOT NULL DEFAULT 0,
    "lastError"     TEXT,
    "correlationId" TEXT NOT NULL,
    "causationId"   TEXT,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt"   TIMESTAMP(3),

    CONSTRAINT "MessageOutbox_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MessageOutbox_status_createdAt_idx"
  ON "partner"."MessageOutbox"("status", "createdAt");
CREATE INDEX "MessageOutbox_correlationId_idx"
  ON "partner"."MessageOutbox"("correlationId");
CREATE INDEX "MessageOutbox_routingKey_idx"
  ON "partner"."MessageOutbox"("routingKey");

ALTER TABLE "partner"."MessageOutbox"
  ADD CONSTRAINT "MessageOutbox_domainEventId_fkey"
  FOREIGN KEY ("domainEventId") REFERENCES "partner"."PartnerDomainEvent"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
