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

-- Fresh installs may have Order without `status` when schema rename was skipped.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'orders' AND table_name = 'Order' AND column_name = 'status'
  ) THEN
    IF EXISTS (
      SELECT 1 FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'orders' AND t.typname = 'OrderStatus'
    ) THEN
      DROP TYPE orders."OrderStatus";
    END IF;

    IF EXISTS (
      SELECT 1 FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'orders' AND t.typname = 'OrderStatus_new'
    ) THEN
      ALTER TYPE orders."OrderStatus_new" RENAME TO "OrderStatus";
    ELSE
      CREATE TYPE orders."OrderStatus" AS ENUM ('PROCESSING', 'COMPLETED', 'FAILED');
    END IF;

    ALTER TABLE orders."Order"
      ADD COLUMN "status" orders."OrderStatus"
        NOT NULL DEFAULT 'PROCESSING'::orders."OrderStatus";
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

-- Repair fresh installs where Prisma pre-creates schema `orders` (multi-schema) and blocks
-- rename from `order` → `orders`, leaving MessageOutbox without `status` in `orders`.
DO $$ BEGIN
  CREATE TYPE orders."OutboxStatus" AS ENUM ('PENDING', 'PUBLISHED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE orders."MessageOutbox"
  ADD COLUMN IF NOT EXISTS "status" orders."OutboxStatus"
    NOT NULL DEFAULT 'PENDING'::orders."OutboxStatus";

CREATE INDEX IF NOT EXISTS "MessageOutbox_status_createdAt_idx"
  ON orders."MessageOutbox"("status", "createdAt");

DROP TABLE IF EXISTS orders."EventLog" CASCADE;
