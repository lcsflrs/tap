CREATE TABLE "partner"."PartnerSeller" (
    "partnerId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "confirmationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerSeller_pkey" PRIMARY KEY ("partnerId", "sellerId")
);

ALTER TABLE "partner"."PartnerSeller" ADD CONSTRAINT "PartnerSeller_partnerId_fkey"
    FOREIGN KEY ("partnerId") REFERENCES "partner"."Partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
