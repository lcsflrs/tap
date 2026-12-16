-- Consolida o write-model no schema `orders` quando ainda há tabelas em `order`
-- e `orders` está incompleto (sem MessageOutbox). Idempotente.
-- Evita DROP SCHEMA em `orders` para não arrastar CASCADE sobre `_prisma_migrations` ou outros objetos.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_tables
    WHERE schemaname = 'orders' AND tablename = 'Order'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_tables
    WHERE schemaname = 'orders' AND tablename = 'MessageOutbox'
  ) THEN
    DROP TABLE IF EXISTS orders."OrderItem" CASCADE;
    DROP TABLE IF EXISTS orders."Order" CASCADE;
  END IF;

  IF to_regclass('order."Order"') IS NOT NULL THEN
    ALTER TABLE "order"."Order" SET SCHEMA orders;
  END IF;
  IF to_regclass('order."OrderItem"') IS NOT NULL THEN
    ALTER TABLE "order"."OrderItem" SET SCHEMA orders;
  END IF;
  IF to_regclass('order."OrderDomainEvent"') IS NOT NULL THEN
    ALTER TABLE "order"."OrderDomainEvent" SET SCHEMA orders;
  END IF;
  IF to_regclass('order."MessageOutbox"') IS NOT NULL THEN
    ALTER TABLE "order"."MessageOutbox" SET SCHEMA orders;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'order')
     AND NOT EXISTS (
       SELECT 1 FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'order' AND c.relkind = 'r'
     ) THEN
    DROP SCHEMA "order" CASCADE;
  END IF;
END
$$;
