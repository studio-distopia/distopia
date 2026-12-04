import { safeFetchForDiscord, safeUrl, validateSafeUrl, type SafeUrl } from "infra-http";
import z from "zod";

export type BotApplication = {
  description: string;
  tags: string[];
  verified: boolean;
  termsOfServiceUrl: SafeUrl | null;
  privacyPolicyUrl: SafeUrl | null;
  /** Only verified (App Directory) bots expose this. */
  guildCount: number | null;
};

const ApplicationSchema = z.object({
  description: z.string().catch(""),
  tags: z.array(z.string()).catch([]),
  is_verified: z.boolean().catch(false),
  terms_of_service_url: z.string().nullish().catch(null),
  privacy_policy_url: z.string().nullish().catch(null),
});

const DirectorySchema = z.object({
  directory_entry: z.object({ guild_count: z.number() }),
});

async function fetchJson(url: SafeUrl, init?: RequestInit): Promise<unknown> {
  const response = await safeFetchForDiscord(url, init).catch(() => null);
  if (!(response instanceof Response) || !response.ok) {
    return null;
  }
  return await response.json().catch(() => null);
}

export class ApplicationController {
  constructor(private readonly token: string) {}

  // Undocumented endpoints. `/rpc` is public and the only place the owner-written app
  // description is readable without the bot's own token; older bots whose user ID differs
  // from the application ID 404 there. The directory one needs any bot token and only
  // answers for verified apps.
  public async fetch(botId: string): Promise<BotApplication | null> {
    const parsed = ApplicationSchema.safeParse(
      await fetchJson(safeUrl`https://discord.com/api/v10/applications/${botId}/rpc`),
    );
    if (!parsed.success) {
      return null;
    }
    const app = parsed.data;
    return {
      description: app.description,
      tags: app.tags,
      verified: app.is_verified,
      termsOfServiceUrl: app.terms_of_service_url
        ? validateSafeUrl(app.terms_of_service_url)
        : null,
      privacyPolicyUrl: app.privacy_policy_url ? validateSafeUrl(app.privacy_policy_url) : null,
      guildCount: app.is_verified ? await this.fetchGuildCount(botId) : null,
    };
  }

  private async fetchGuildCount(botId: string): Promise<number | null> {
    const parsed = DirectorySchema.safeParse(
      await fetchJson(
        safeUrl`https://discord.com/api/v10/application-directory/applications/${botId}`,
        {
          headers: { Authorization: `Bot ${this.token}` },
        },
      ),
    );
    return parsed.success ? parsed.data.directory_entry.guild_count : null;
  }
}
