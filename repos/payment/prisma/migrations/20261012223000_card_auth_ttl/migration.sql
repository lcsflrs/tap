-- AlterTable
ALTER TABLE "SavedCard" ADD COLUMN "authenticationExpiresAt" TIMESTAMP(3);

UPDATE "SavedCard"
SET "authenticationExpiresAt" = NOW() + INTERVAL '15 minutes'
WHERE "authenticated" = false;
