export type BotAdVisibility = "pub" | "private";

export type BotAd = {
  readonly botId: string;
  userId: string;
  visibility: BotAdVisibility;
  updatedAt: Date;
  createdAt: Date;
};
