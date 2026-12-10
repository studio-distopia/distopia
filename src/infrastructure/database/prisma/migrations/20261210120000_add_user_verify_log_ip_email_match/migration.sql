-- AlterTable
ALTER TABLE "UserVerifyLog" DROP COLUMN "email",
ADD COLUMN     "emailHash" TEXT,
ADD COLUMN     "ipHash" TEXT,
ADD COLUMN     "sameEmailUserIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "sameIpUserIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE INDEX "UserVerifyLog_guildId_ipHash_idx" ON "UserVerifyLog"("guildId", "ipHash");

-- CreateIndex
CREATE INDEX "UserVerifyLog_guildId_emailHash_idx" ON "UserVerifyLog"("guildId", "emailHash");

-- CreateIndex
CREATE INDEX "UserVerifyLog_createdAt_idx" ON "UserVerifyLog"("createdAt");

