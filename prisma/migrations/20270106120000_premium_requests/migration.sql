-- Pedidos de premium (a pessoa pede, o admin aceita ou recusa) e os avisos correspondentes.
ALTER TYPE "NotificationKind" ADD VALUE 'PREMIUM_REQUEST';
ALTER TYPE "NotificationKind" ADD VALUE 'PREMIUM_GRANTED';

CREATE TYPE "PremiumRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'DECLINED');

CREATE TABLE "PremiumRequest" (
    "userId" TEXT NOT NULL,
    "status" "PremiumRequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "PremiumRequest_pkey" PRIMARY KEY ("userId")
);

CREATE INDEX "PremiumRequest_status_createdAt_idx" ON "PremiumRequest"("status", "createdAt");

ALTER TABLE "PremiumRequest" ADD CONSTRAINT "PremiumRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
