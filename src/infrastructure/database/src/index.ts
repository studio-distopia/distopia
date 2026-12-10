import { PrismaPg } from "@prisma/adapter-pg";

import { DatabaseClient } from "./DatabaseClient";
import { PrismaClient } from "./prisma-client/client";

function genPrismaClient(databaseUrl: string) {
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: databaseUrl,
    }),
  });
}

// userDiscordSecret (USER_DISCORD_ENCRYPTION_KEY) is only needed by processes that read or
// write UserDiscord's OAuth2 tokens: web, schedulemanager and verify.
export function genDatabaseClient(databaseUrl: string, userDiscordSecret?: string) {
  return new DatabaseClient(genPrismaClient(databaseUrl), userDiscordSecret);
}

export * from "./DatabaseClient/index";
export * from "./types/index";
