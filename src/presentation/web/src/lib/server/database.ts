import { DATABASE_URL, USER_DISCORD_ENCRYPTION_KEY } from "$app/env/private";
import { genDatabaseClient } from "infra-database";

export const database = genDatabaseClient(DATABASE_URL!, USER_DISCORD_ENCRYPTION_KEY);
