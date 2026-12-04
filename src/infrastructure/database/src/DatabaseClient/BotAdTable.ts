import type { BotAd, BotAdVisibility } from "../types/BotAd";
import { Base } from "./Base";

export class BotAdTable extends Base {
  public async findPublicSortDate(): Promise<BotAd[]> {
    return await this.prisma.botAd.findMany({
      where: { visibility: "pub" },
      orderBy: { createdAt: "desc" },
    });
  }

  /** Returns null when the bot is already listed. */
  public async create(botId: string, userId: string): Promise<BotAd | null> {
    const [created] = await this.prisma.botAd.createManyAndReturn({
      data: { botId, userId },
      skipDuplicates: true,
    });
    return created ?? null;
  }

  public async setVisibility(botId: string, visibility: BotAdVisibility): Promise<boolean> {
    const { count } = await this.prisma.botAd.updateMany({
      where: { botId },
      data: { visibility },
    });
    return count > 0;
  }
}
