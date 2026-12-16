-- Inicializa o schema `inventory` com:
--   InventoryReservation + InventoryReservationItem  (state)
--   InventoryDomainEvent                              (event store por agregado)
--   MessageOutbox                                     (entrega at-least-once)
-- Todos escritos na mesma transação do reserve para satisfazer Transactional Outbox.

CREATE SCHEMA IF NOT EXISTS "inventory";

DO $$
BEGIN
  CREATE TYPE "inventory"."InventoryReservationStatus" AS ENUM (
    'RESERVED',
    'FAILED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

DO $$
BEGIN
  CREATE TYPE "inventory"."OutboxStatus" AS ENUM (
    'PENDING',
    'PUBLISHED',
    'FAILED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE "inventory"."InventoryReservation" (
    "id"             TEXT NOT NULL,
    "orderId"        TEXT NOT NULL,
    "status"         "inventory"."InventoryReservationStatus" NOT NULL DEFAULT 'RESERVED'::"inventory"."InventoryReservationStatus",
    "failureReason"  TEXT,
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"      TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryReservation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InventoryReservation_orderId_key"
  ON "inventory"."InventoryReservation"("orderId");

CREATE TABLE "inventory"."InventoryReservationItem" (
    "id"             TEXT NOT NULL,
    "reservationId"  TEXT NOT NULL,
    "productId"      TEXT NOT NULL,
    "productName"    TEXT NOT NULL,
    "quantity"       INTEGER NOT NULL,

    CONSTRAINT "InventoryReservationItem_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "inventory"."InventoryReservationItem"
  ADD CONSTRAINT "InventoryReservationItem_reservationId_fkey"
  FOREIGN KEY ("reservationId") REFERENCES "inventory"."InventoryReservation"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "inventory"."InventoryDomainEvent" (
    "id"               TEXT NOT NULL,
    "aggregateType"    TEXT NOT NULL DEFAULT 'InventoryReservation',
    "aggregateId"      TEXT NOT NULL,
    "aggregateVersion" INTEGER NOT NULL,
    "eventType"        TEXT NOT NULL,
    "eventVersion"     INTEGER NOT NULL DEFAULT 1,
    "payload"          JSONB NOT NULL,
    "occurredAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryDomainEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InventoryDomainEvent_aggregateId_aggregateVersion_key"
  ON "inventory"."InventoryDomainEvent"("aggregateId", "aggregateVersion");
CREATE INDEX "InventoryDomainEvent_aggregateId_occurredAt_idx"
  ON "inventory"."InventoryDomainEvent"("aggregateId", "occurredAt");
CREATE INDEX "InventoryDomainEvent_eventType_idx"
  ON "inventory"."InventoryDomainEvent"("eventType");

ALTER TABLE "inventory"."InventoryDomainEvent"
  ADD CONSTRAINT "InventoryDomainEvent_aggregateId_fkey"
  FOREIGN KEY ("aggregateId") REFERENCES "inventory"."InventoryReservation"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "inventory"."MessageOutbox" (
    "id"            TEXT NOT NULL,
    "domainEventId" TEXT,
    "routingKey"    TEXT NOT NULL,
    "envelope"      JSONB NOT NULL,
    "status"        "inventory"."OutboxStatus" NOT NULL DEFAULT 'PENDING'::"inventory"."OutboxStatus",
    "attempts"      INTEGER NOT NULL DEFAULT 0,
    "lastError"     TEXT,
    "correlationId" TEXT NOT NULL,
    "causationId"   TEXT,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt"   TIMESTAMP(3),

    CONSTRAINT "MessageOutbox_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MessageOutbox_status_createdAt_idx"
  ON "inventory"."MessageOutbox"("status", "createdAt");
CREATE INDEX "MessageOutbox_correlationId_idx"
  ON "inventory"."MessageOutbox"("correlationId");
CREATE INDEX "MessageOutbox_routingKey_idx"
  ON "inventory"."MessageOutbox"("routingKey");

ALTER TABLE "inventory"."MessageOutbox"
  ADD CONSTRAINT "MessageOutbox_domainEventId_fkey"
  FOREIGN KEY ("domainEventId") REFERENCES "inventory"."InventoryDomainEvent"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
