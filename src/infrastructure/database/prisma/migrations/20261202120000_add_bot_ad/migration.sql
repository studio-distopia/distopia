-- CreateTable
CREATE TABLE "BotAd" (
    "botId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BotAd_pkey" PRIMARY KEY ("botId")
);

-- CreateIndex
CREATE INDEX "BotAd_userId_idx" ON "BotAd"("userId");
