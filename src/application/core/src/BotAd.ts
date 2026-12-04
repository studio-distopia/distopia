import type { BotAdVisibility } from "infra-database/types";
import type { BotApplication } from "infra-discord";

import { Base } from "./Base";

export type { BotAdVisibility } from "infra-database/types";

export type BotAdView = BotApplication & {
  botId: string;
  name: string;
  avatarUrl: string | null;
};

const NO_APPLICATION: BotApplication = {
  description: "",
  tags: [],
  verified: false,
  termsOfServiceUrl: null,
  privacyPolicyUrl: null,
  guildCount: null,
};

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
            ...((await this.state.discord.application.fetch(botId)) ?? NO_APPLICATION),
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
}
