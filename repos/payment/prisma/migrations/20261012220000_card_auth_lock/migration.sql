-- AlterTable
ALTER TABLE "SavedCard" ADD COLUMN "authenticationAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "SavedCard" ADD COLUMN "blocked" BOOLEAN NOT NULL DEFAULT false;
