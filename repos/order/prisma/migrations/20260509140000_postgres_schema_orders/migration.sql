-- Nome do schema Postgres alinhado a `orders` (evita confusão com a palavra reservada `ORDER` e casa com o que costuma ser criado manualmente).
-- Quem já tinha o schema `order` da migração anterior: renomeia para `orders`.
-- Se existir um schema `orders` vazio (sem tabelas), remove para liberar o nome antes do rename.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'orders') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'orders') THEN
      DROP SCHEMA "orders" CASCADE;
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'order')
     AND NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'orders') THEN
    ALTER SCHEMA "order" RENAME TO "orders";
  END IF;
END
$$;
