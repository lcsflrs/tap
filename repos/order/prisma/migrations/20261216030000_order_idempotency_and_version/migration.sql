-- Idempotência do createOrder e controle otimista de concorrência no Order.

ALTER TABLE orders."Order"
  ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT,
  ADD COLUMN IF NOT EXISTS "requestHash" TEXT,
  ADD COLUMN IF NOT EXISTS "correlationId" TEXT,
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 0;

-- NULLs não colidem no Postgres: pedidos antigos (sem chave) continuam válidos.
CREATE UNIQUE INDEX IF NOT EXISTS "Order_customerId_idempotencyKey_key"
  ON orders."Order"("customerId", "idempotencyKey");
