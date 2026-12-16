-- Substitui EventLog por OrderDomainEvent (stream por agregado) + MessageOutbox (entrega at-least-once).
-- Ambos escritos na mesma transação do Order/OrderItem. Worker de publicação será adicionado depois.

DROP TABLE IF EXISTS "public"."EventLog" CASCADE;

DO $$
BEGIN
  CREATE TYPE "public"."OutboxStatus" AS ENUM (
    'PENDING',
    'PUBLISHED',
    'FAILED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE "public"."OrderDomainEvent" (
    "id"               TEXT NOT NULL,
    "aggregateType"    TEXT NOT NULL DEFAULT 'Order',
    "aggregateId"      TEXT NOT NULL,
    "aggregateVersion" INTEGER NOT NULL,
    "eventType"        TEXT NOT NULL,
    "eventVersion"     INTEGER NOT NULL DEFAULT 1,
    "payload"          JSONB NOT NULL,
    "occurredAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderDomainEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OrderDomainEvent_aggregateId_aggregateVersion_key"
  ON "public"."OrderDomainEvent"("aggregateId", "aggregateVersion");
CREATE INDEX "OrderDomainEvent_aggregateId_occurredAt_idx"
  ON "public"."OrderDomainEvent"("aggregateId", "occurredAt");
CREATE INDEX "OrderDomainEvent_eventType_idx"
  ON "public"."OrderDomainEvent"("eventType");

ALTER TABLE "public"."OrderDomainEvent"
  ADD CONSTRAINT "OrderDomainEvent_aggregateId_fkey"
  FOREIGN KEY ("aggregateId") REFERENCES "public"."Order"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "public"."MessageOutbox" (
    "id"            TEXT NOT NULL,
    "domainEventId" TEXT,
    "routingKey"    TEXT NOT NULL,
    "envelope"      JSONB NOT NULL,
    "status"        "public"."OutboxStatus" NOT NULL DEFAULT 'PENDING'::"public"."OutboxStatus",
    "attempts"      INTEGER NOT NULL DEFAULT 0,
    "lastError"     TEXT,
    "correlationId" TEXT NOT NULL,
    "causationId"   TEXT,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt"   TIMESTAMP(3),

    CONSTRAINT "MessageOutbox_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MessageOutbox_status_createdAt_idx"
  ON "public"."MessageOutbox"("status", "createdAt");
CREATE INDEX "MessageOutbox_correlationId_idx"
  ON "public"."MessageOutbox"("correlationId");
CREATE INDEX "MessageOutbox_routingKey_idx"
  ON "public"."MessageOutbox"("routingKey");

ALTER TABLE "public"."MessageOutbox"
  ADD CONSTRAINT "MessageOutbox_domainEventId_fkey"
  FOREIGN KEY ("domainEventId") REFERENCES "public"."OrderDomainEvent"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
