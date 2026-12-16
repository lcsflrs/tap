CREATE TABLE "partner"."Partner" (
    "id"                    TEXT NOT NULL,
    "authSubjectId"         TEXT NOT NULL,
    "onboardingApprovalId"  TEXT NOT NULL,
    "createdAt"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"             TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Partner_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Partner_onboardingApprovalId_key"
  ON "partner"."Partner"("onboardingApprovalId");

CREATE INDEX "Partner_authSubjectId_idx"
  ON "partner"."Partner"("authSubjectId");
