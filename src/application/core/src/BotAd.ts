import type { BotAdVisibility } from "infra-database/types";
import { safeFetchForDiscord, safeUrl } from "infra-http";
import z from "zod";

import { Base } from "./Base";

export type { BotAdVisibility } from "infra-database/types";

export type BotAdView = {
  botId: string;
  name: string;
  avatarUrl: string | null;
  description: string;
};

const ApplicationSchema = z.object({ description: z.string() });

export class BotAd extends Base {
  public sortedDatas: BotAdView[] = [];

  public async updateCache() {
    this.sortedDatas = (
      await Promise.all(
        (await this.state.database.botAd.findPublicSortDate()).map(async ({ botId }) => {
          const bot = await this.state.discord.user.find(botId);
          if (!bot) {
            return null;
          }
          return {
            botId,
            name: bot.name,
            avatarUrl: bot.avatarUrl ?? null,
            description: await this.fetchDescription(botId),
          };
        }),
      )
    ).filter((bot) => bot !== null);
  }

  public async add(botId: string, userId: string): Promise<boolean> {
    return (await this.state.database.botAd.create(botId, userId)) !== null;
  }

  public async setVisibility(botId: string, visibility: BotAdVisibility): Promise<boolean> {
    return await this.state.database.botAd.setVisibility(botId, visibility);
  }

  // Undocumented public endpoint; the only place the owner-written app description is
  // readable without the bot's token. Older bots whose user ID differs from the
  // application ID 404 here, so any failure just shows no description.
  private async fetchDescription(botId: string): Promise<string> {
    const response = await safeFetchForDiscord(
      safeUrl`https://discord.com/api/v10/applications/${botId}/rpc`,
    ).catch(() => null);
    if (!(response instanceof Response) || !response.ok) {
      return "";
    }
    const parsed = ApplicationSchema.safeParse(await response.json().catch(() => null));
    return parsed.success ? parsed.data.description : "";
  }
}
