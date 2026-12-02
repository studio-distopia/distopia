import type { BotAd } from "../types/BotAd";
import { Base } from "./Base";

export class BotAdTable extends Base {
  public async findAllSortDate(): Promise<BotAd[]> {
    return await this.prisma.botAd.findMany({ orderBy: { createdAt: "desc" } });
  }

  /** Returns null when the bot is already listed. */
  public async create(botId: string, userId: string): Promise<BotAd | null> {
    const [created] = await this.prisma.botAd.createManyAndReturn({
      data: { botId, userId },
      skipDuplicates: true,
    });
    return created ?? null;
  }

  public async delete(botId: string): Promise<boolean> {
    const { count } = await this.prisma.botAd.deleteMany({ where: { botId } });
    return count > 0;
  }
}
