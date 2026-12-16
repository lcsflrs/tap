CREATE TYPE "partner"."OperationKind" AS ENUM ('ESTABLISHMENT', 'EVENT');

CREATE TYPE "partner"."ChargeActivationStatus" AS ENUM ('NOT_ACTIVATED_FOR_CHARGING', 'ACTIVATED_FOR_CHARGING');

CREATE TABLE "partner"."Operation" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "partner"."OperationKind" NOT NULL,
    "sellerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Operation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "partner"."Bar" (
    "id" TEXT NOT NULL,
    "ownerOperationId" TEXT NOT NULL,
    "chargeActivationStatus" "partner"."ChargeActivationStatus" NOT NULL DEFAULT 'NOT_ACTIVATED_FOR_CHARGING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bar_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Operation_partnerId_name_key" ON "partner"."Operation"("partnerId", "name");

CREATE INDEX "Operation_partnerId_idx" ON "partner"."Operation"("partnerId");

CREATE INDEX "Bar_ownerOperationId_idx" ON "partner"."Bar"("ownerOperationId");

ALTER TABLE "partner"."Operation" ADD CONSTRAINT "Operation_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partner"."Partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "partner"."Bar" ADD CONSTRAINT "Bar_ownerOperationId_fkey" FOREIGN KEY ("ownerOperationId") REFERENCES "partner"."Operation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
