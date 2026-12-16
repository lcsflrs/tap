-- Inicializa o schema `payment` com:
--   Payment                                 (state)
--   PaymentDomainEvent                      (event store por agregado)
--   MessageOutbox                           (entrega at-least-once)
-- Todos escritos na mesma transação do approve para satisfazer Transactional Outbox.

CREATE SCHEMA IF NOT EXISTS "payment";

DO $$
BEGIN
  CREATE TYPE "payment"."PaymentStatus" AS ENUM (
    'APPROVED',
    'FAILED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

DO $$
BEGIN
  CREATE TYPE "payment"."OutboxStatus" AS ENUM (
    'PENDING',
    'PUBLISHED',
    'FAILED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE "payment"."Payment" (
    "id"            TEXT NOT NULL,
    "orderId"       TEXT NOT NULL,
    "totalInCents"  INTEGER NOT NULL,
    "installments"  INTEGER NOT NULL DEFAULT 1,
    "status"        "payment"."PaymentStatus" NOT NULL DEFAULT 'APPROVED'::"payment"."PaymentStatus",
    "failureReason" TEXT,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Payment_orderId_key" ON "payment"."Payment"("orderId");

CREATE TABLE "payment"."PaymentDomainEvent" (
    "id"               TEXT NOT NULL,
    "aggregateType"    TEXT NOT NULL DEFAULT 'Payment',
    "aggregateId"      TEXT NOT NULL,
    "aggregateVersion" INTEGER NOT NULL,
    "eventType"        TEXT NOT NULL,
    "eventVersion"     INTEGER NOT NULL DEFAULT 1,
    "payload"          JSONB NOT NULL,
    "occurredAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentDomainEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PaymentDomainEvent_aggregateId_aggregateVersion_key"
  ON "payment"."PaymentDomainEvent"("aggregateId", "aggregateVersion");
CREATE INDEX "PaymentDomainEvent_aggregateId_occurredAt_idx"
  ON "payment"."PaymentDomainEvent"("aggregateId", "occurredAt");
CREATE INDEX "PaymentDomainEvent_eventType_idx"
  ON "payment"."PaymentDomainEvent"("eventType");

ALTER TABLE "payment"."PaymentDomainEvent"
  ADD CONSTRAINT "PaymentDomainEvent_aggregateId_fkey"
  FOREIGN KEY ("aggregateId") REFERENCES "payment"."Payment"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "payment"."MessageOutbox" (
    "id"            TEXT NOT NULL,
    "domainEventId" TEXT,
    "routingKey"    TEXT NOT NULL,
    "envelope"      JSONB NOT NULL,
    "status"        "payment"."OutboxStatus" NOT NULL DEFAULT 'PENDING'::"payment"."OutboxStatus",
    "attempts"      INTEGER NOT NULL DEFAULT 0,
    "lastError"     TEXT,
    "correlationId" TEXT NOT NULL,
    "causationId"   TEXT,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt"   TIMESTAMP(3),

    CONSTRAINT "MessageOutbox_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MessageOutbox_status_createdAt_idx"
  ON "payment"."MessageOutbox"("status", "createdAt");
CREATE INDEX "MessageOutbox_correlationId_idx"
  ON "payment"."MessageOutbox"("correlationId");
CREATE INDEX "MessageOutbox_routingKey_idx"
  ON "payment"."MessageOutbox"("routingKey");

ALTER TABLE "payment"."MessageOutbox"
  ADD CONSTRAINT "MessageOutbox_domainEventId_fkey"
  FOREIGN KEY ("domainEventId") REFERENCES "payment"."PaymentDomainEvent"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
