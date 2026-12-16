-- Schema dedicado ao serviço `order` (alinhado a `payment` / `inventory`).
-- Configure `DATABASE_URL` com `?schema=order` para o Prisma e o runtime usarem este schema.

-- Permite reaplicar após falha (remove schema `order` parcial de tentativa anterior).
DROP SCHEMA IF EXISTS "order" CASCADE;

CREATE SCHEMA "order";

DO $$
BEGIN
  CREATE TYPE "order"."OrderStatus" AS ENUM (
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

DO $$
BEGIN
  CREATE TYPE "order"."OutboxStatus" AS ENUM (
    'PENDING',
    'PUBLISHED',
    'FAILED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE "order"."Order" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "installments" INTEGER NOT NULL DEFAULT 1,
    "status" "order"."OrderStatus" NOT NULL DEFAULT 'PENDING'::"order"."OrderStatus",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "order"."OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceInCents" INTEGER NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "order"."OrderDomainEvent" (
    "id" TEXT NOT NULL,
    "aggregateType" TEXT NOT NULL DEFAULT 'Order',
    "aggregateId" TEXT NOT NULL,
    "aggregateVersion" INTEGER NOT NULL,
    "eventType" TEXT NOT NULL,
    "eventVersion" INTEGER NOT NULL DEFAULT 1,
    "payload" JSONB NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderDomainEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OrderDomainEvent_aggregateId_aggregateVersion_key"
  ON "order"."OrderDomainEvent"("aggregateId", "aggregateVersion");
CREATE INDEX "OrderDomainEvent_aggregateId_occurredAt_idx"
  ON "order"."OrderDomainEvent"("aggregateId", "occurredAt");
CREATE INDEX "OrderDomainEvent_eventType_idx"
  ON "order"."OrderDomainEvent"("eventType");

ALTER TABLE "order"."OrderDomainEvent"
  ADD CONSTRAINT "OrderDomainEvent_aggregateId_fkey"
  FOREIGN KEY ("aggregateId") REFERENCES "order"."Order"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "order"."MessageOutbox" (
    "id" TEXT NOT NULL,
    "domainEventId" TEXT,
    "routingKey" TEXT NOT NULL,
    "envelope" JSONB NOT NULL,
    "status" "order"."OutboxStatus" NOT NULL DEFAULT 'PENDING'::"order"."OutboxStatus",
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "correlationId" TEXT NOT NULL,
    "causationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "MessageOutbox_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MessageOutbox_status_createdAt_idx"
  ON "order"."MessageOutbox"("status", "createdAt");
CREATE INDEX "MessageOutbox_correlationId_idx"
  ON "order"."MessageOutbox"("correlationId");
CREATE INDEX "MessageOutbox_routingKey_idx"
  ON "order"."MessageOutbox"("routingKey");

ALTER TABLE "order"."MessageOutbox"
  ADD CONSTRAINT "MessageOutbox_domainEventId_fkey"
  FOREIGN KEY ("domainEventId") REFERENCES "order"."OrderDomainEvent"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "order"."OrderItem"
  ADD CONSTRAINT "OrderItem_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "order"."Order"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Copia dados legados em `public` (se existirem), antes de remover as tabelas antigas.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'Order' AND c.relkind = 'r'
  ) THEN
    INSERT INTO "order"."Order" ("id", "customerId", "shopId", "installments", "status", "createdAt", "updatedAt")
    SELECT
      o."id",
      o."customerId",
      o."shopId",
      o."installments",
      o."status"::text::"order"."OrderStatus",
      o."createdAt",
      o."updatedAt"
    FROM "public"."Order" AS o
    ON CONFLICT ("id") DO NOTHING;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'OrderItem' AND c.relkind = 'r'
  ) THEN
    INSERT INTO "order"."OrderItem" ("id", "orderId", "productId", "productName", "quantity", "unitPriceInCents")
    SELECT i."id", i."orderId", i."productId", i."productName", i."quantity", i."unitPriceInCents"
    FROM "public"."OrderItem" AS i
    ON CONFLICT ("id") DO NOTHING;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'OrderDomainEvent' AND c.relkind = 'r'
  ) THEN
    INSERT INTO "order"."OrderDomainEvent" (
      "id", "aggregateType", "aggregateId", "aggregateVersion", "eventType", "eventVersion", "payload", "occurredAt"
    )
    SELECT
      e."id",
      e."aggregateType",
      e."aggregateId",
      e."aggregateVersion",
      e."eventType",
      e."eventVersion",
      e."payload",
      e."occurredAt"
    FROM "public"."OrderDomainEvent" AS e
    ON CONFLICT ("id") DO NOTHING;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'MessageOutbox' AND c.relkind = 'r'
  ) THEN
    INSERT INTO "order"."MessageOutbox" (
      "id", "domainEventId", "routingKey", "envelope", "status", "attempts", "lastError",
      "correlationId", "causationId", "createdAt", "publishedAt"
    )
    SELECT
      m."id",
      m."domainEventId",
      m."routingKey",
      m."envelope",
      m."status"::text::"order"."OutboxStatus",
      m."attempts",
      m."lastError",
      m."correlationId",
      m."causationId",
      m."createdAt",
      m."publishedAt"
    FROM "public"."MessageOutbox" AS m
    ON CONFLICT ("id") DO NOTHING;
  END IF;
END
$$;

DROP TABLE IF EXISTS "public"."MessageOutbox" CASCADE;
DROP TABLE IF EXISTS "public"."OrderDomainEvent" CASCADE;
DROP TABLE IF EXISTS "public"."OrderItem" CASCADE;
DROP TABLE IF EXISTS "public"."Order" CASCADE;
DROP TABLE IF EXISTS "public"."EventLog" CASCADE;
DROP TYPE IF EXISTS "public"."OutboxStatus";
DROP TYPE IF EXISTS "public"."OrderStatus";
