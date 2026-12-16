-- Prisma 7 com @prisma/adapter-pg estava gerando SQL para public.* enquanto o
-- datamodel usava @@schema("api_gateway"). Alinhamos o schema Prisma a `public`
-- e recriamos os objetos aqui. Remove o schema api_gateway (dev).

DROP SCHEMA IF EXISTS "api_gateway" CASCADE;

DROP TABLE IF EXISTS "public"."EventLog" CASCADE;
DROP TABLE IF EXISTS "public"."OrderItem" CASCADE;
DROP TABLE IF EXISTS "public"."Order" CASCADE;
DROP TYPE IF EXISTS "public"."OrderStatus";

DO $$
BEGIN
  CREATE TYPE "public"."OrderStatus" AS ENUM (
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

CREATE TABLE "public"."Order" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "installments" INTEGER NOT NULL DEFAULT 1,
    "status" "public"."OrderStatus" NOT NULL DEFAULT 'PENDING'::"public"."OrderStatus",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "public"."OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceInCents" INTEGER NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "public"."EventLog" (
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

CREATE UNIQUE INDEX "EventLog_eventId_key" ON "public"."EventLog"("eventId");
CREATE INDEX "EventLog_correlationId_idx" ON "public"."EventLog"("correlationId");
CREATE INDEX "EventLog_eventType_idx" ON "public"."EventLog"("eventType");

ALTER TABLE "public"."OrderItem"
  ADD CONSTRAINT "OrderItem_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "public"."Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "public"."EventLog"
  ADD CONSTRAINT "EventLog_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "public"."Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;
