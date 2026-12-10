-- AlterTable
ALTER TABLE "UserVerifyLog" ADD COLUMN     "ipHash" TEXT,
ADD COLUMN     "sameEmailUserIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "sameIpUserIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE INDEX "UserVerifyLog_guildId_ipHash_idx" ON "UserVerifyLog"("guildId", "ipHash");

-- CreateIndex
CREATE INDEX "UserVerifyLog_guildId_email_idx" ON "UserVerifyLog"("guildId", "email");
