-- A migração inicial usava nomes não qualificados; com search_path = public os objetos
-- foram criados em `public`, enquanto o Prisma (@@schema("api_gateway")) consulta `api_gateway`.
-- Esta migração remove cópias em public (se existirem) e garante o DDL em api_gateway.

DROP TABLE IF EXISTS "public"."EventLog" CASCADE;
DROP TABLE IF EXISTS "public"."OrderItem" CASCADE;
DROP TABLE IF EXISTS "public"."Order" CASCADE;
DROP TYPE IF EXISTS "public"."OrderStatus";

CREATE SCHEMA IF NOT EXISTS "api_gateway";

DO $$
BEGIN
  CREATE TYPE "api_gateway"."OrderStatus" AS ENUM (
    'PENDING',
    'PAYMENT_APPROVED',
    'PAYMENT_FAILED',
    'INVENTORY_RESERVED',
    'INVENTORY_FAILED',
    'SHIPPED',
    'SHIPMENT_FAILED',
    'CANCELLED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE IF NOT EXISTS "api_gateway"."Order" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "installments" INTEGER NOT NULL DEFAULT 1,
    "status" "api_gateway"."OrderStatus" NOT NULL DEFAULT 'PENDING'::"api_gateway"."OrderStatus",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "api_gateway"."OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceInCents" INTEGER NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "api_gateway"."EventLog" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "eventVersion" INTEGER NOT NULL DEFAULT 1,
    "producer" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "causationId" TEXT,
    "payload" JSONB NOT NULL,
    "metadata" JSONB,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "orderId" TEXT,

    CONSTRAINT "EventLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "EventLog_eventId_key" ON "api_gateway"."EventLog"("eventId");
CREATE INDEX IF NOT EXISTS "EventLog_correlationId_idx" ON "api_gateway"."EventLog"("correlationId");
CREATE INDEX IF NOT EXISTS "EventLog_eventType_idx" ON "api_gateway"."EventLog"("eventType");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'OrderItem_orderId_fkey' AND n.nspname = 'api_gateway'
  ) THEN
    ALTER TABLE "api_gateway"."OrderItem"
      ADD CONSTRAINT "OrderItem_orderId_fkey"
      FOREIGN KEY ("orderId") REFERENCES "api_gateway"."Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'EventLog_orderId_fkey' AND n.nspname = 'api_gateway'
  ) THEN
    ALTER TABLE "api_gateway"."EventLog"
      ADD CONSTRAINT "EventLog_orderId_fkey"
      FOREIGN KEY ("orderId") REFERENCES "api_gateway"."Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;
