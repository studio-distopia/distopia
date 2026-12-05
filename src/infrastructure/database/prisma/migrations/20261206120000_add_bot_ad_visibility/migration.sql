-- 20261202120000_add_bot_ad was edited after it had already been applied, so databases that
-- ran its first version lack these. IF NOT EXISTS keeps this a no-op where the edited version ran.

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "BotAdVisibility" AS ENUM ('pub', 'private');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "BotAd"
    ADD COLUMN IF NOT EXISTS "visibility" "BotAdVisibility" NOT NULL DEFAULT 'pub',
    ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "BotAd" ALTER COLUMN "updatedAt" DROP DEFAULT;
