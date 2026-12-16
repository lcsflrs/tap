-- CreateEnum
CREATE TYPE "DefaultPaymentMethod" AS ENUM ('CARD', 'BALANCE');

-- CreateTable
CREATE TABLE "CustomerWallet" (
    "id" TEXT NOT NULL,
    "customerId" INTEGER NOT NULL,
    "defaultPaymentMethod" "DefaultPaymentMethod",
    "defaultCardId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerWallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedCard" (
    "id" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'iopay',
    "providerCardId" TEXT NOT NULL,
    "cardToken" TEXT NOT NULL,
    "first4Digits" TEXT NOT NULL,
    "last4Digits" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "expirationMonth" TEXT NOT NULL,
    "expirationYear" TEXT NOT NULL,
    "holderName" TEXT NOT NULL,
    "authenticated" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedCard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CustomerWallet_customerId_key" ON "CustomerWallet"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedCard_walletId_provider_providerCardId_key" ON "SavedCard"("walletId", "provider", "providerCardId");

-- CreateIndex
CREATE INDEX "SavedCard_walletId_idx" ON "SavedCard"("walletId");

-- AddForeignKey
ALTER TABLE "SavedCard" ADD CONSTRAINT "SavedCard_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "CustomerWallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
