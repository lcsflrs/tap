-- Two-phase inventory + dedupe inbound.

DO $$ BEGIN
  ALTER TYPE "inventory"."InventoryReservationStatus" ADD VALUE 'CONFIRMED';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "inventory"."InventoryReservationStatus" ADD VALUE 'RELEASED';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "inventory"."ProcessedInboundEvent" (
  "eventId"     TEXT NOT NULL,
  "eventType"   TEXT NOT NULL,
  "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProcessedInboundEvent_pkey" PRIMARY KEY ("eventId")
);

CREATE INDEX IF NOT EXISTS "ProcessedInboundEvent_processedAt_idx"
  ON "inventory"."ProcessedInboundEvent"("processedAt");
