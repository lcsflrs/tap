-- SAGA orquestrada: novos enums/campos no Order + dedupe inbound.

CREATE SCHEMA IF NOT EXISTS orders;

DO $$ BEGIN
  CREATE TYPE orders."OrderSagaStep" AS ENUM (
    'AWAITING_RESERVE',
    'AWAITING_INVENTORY_RESULT',
    'AWAITING_PAYMENT',
    'AWAITING_CONFIRM',
    'AWAITING_RELEASE',
    'DONE'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE orders."OrderFailurePhase" AS ENUM ('INVENTORY', 'PAYMENT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE orders."OrderStatus_new" AS ENUM ('PROCESSING', 'COMPLETED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_tables
    WHERE schemaname = 'orders' AND tablename = 'Order'
  ) THEN
    ALTER TABLE orders."Order"
      ADD COLUMN IF NOT EXISTS "sagaStep" orders."OrderSagaStep"
        NOT NULL DEFAULT 'AWAITING_RESERVE'::orders."OrderSagaStep",
      ADD COLUMN IF NOT EXISTS "failureReason" TEXT,
      ADD COLUMN IF NOT EXISTS "failurePhase" orders."OrderFailurePhase";

    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'orders' AND table_name = 'Order'
        AND column_name = 'status' AND udt_schema = 'orders'
        AND udt_name = 'OrderStatus'
    ) THEN
      ALTER TABLE orders."Order"
        ALTER COLUMN "status" DROP DEFAULT;

      ALTER TABLE orders."Order"
        ALTER COLUMN "status" TYPE orders."OrderStatus_new"
        USING (
          CASE "status"::text
            WHEN 'PENDING' THEN 'PROCESSING'
            WHEN 'PAYMENT_APPROVED' THEN 'PROCESSING'
            WHEN 'INVENTORY_RESERVED' THEN 'PROCESSING'
            WHEN 'SHIPPED' THEN 'COMPLETED'
            WHEN 'CANCELLED' THEN 'FAILED'
            WHEN 'PAYMENT_FAILED' THEN 'FAILED'
            WHEN 'INVENTORY_FAILED' THEN 'FAILED'
            WHEN 'SHIPMENT_FAILED' THEN 'FAILED'
            ELSE 'PROCESSING'
          END
        )::orders."OrderStatus_new";

      DROP TYPE IF EXISTS orders."OrderStatus";
      ALTER TYPE orders."OrderStatus_new" RENAME TO "OrderStatus";
      ALTER TABLE orders."Order"
        ALTER COLUMN "status" SET DEFAULT 'PROCESSING'::orders."OrderStatus";
    END IF;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS orders."ProcessedInboundEvent" (
  "eventId"     TEXT NOT NULL,
  "eventType"   TEXT NOT NULL,
  "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProcessedInboundEvent_pkey" PRIMARY KEY ("eventId")
);

CREATE INDEX IF NOT EXISTS "ProcessedInboundEvent_processedAt_idx"
  ON orders."ProcessedInboundEvent"("processedAt");
