-- SAGA payment: dedupe inbound (CONFIRMED/REFUNDED permanecem no enum legado, não usados).

CREATE TABLE IF NOT EXISTS "ProcessedInboundEvent" (
  "eventId"     TEXT NOT NULL,
  "eventType"   TEXT NOT NULL,
  "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProcessedInboundEvent_pkey" PRIMARY KEY ("eventId")
);

CREATE INDEX IF NOT EXISTS "ProcessedInboundEvent_processedAt_idx"
  ON "ProcessedInboundEvent"("processedAt");
