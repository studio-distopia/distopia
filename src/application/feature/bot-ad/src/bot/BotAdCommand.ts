import {
  ApplicationCommandOptionType,
  MessageFlags,
  type CacheType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type RESTPostAPIChatInputApplicationCommandsJSONBody,
  type User,
} from "discord.js";
import { ChatInputCommandBase } from "presentation-bot-kit/base/ChatInputCommandBase";

type Options = {
  bot: User;
};

export class BotAdCommand extends ChatInputCommandBase<Options> {
  public override register: RESTPostAPIChatInputApplicationCommandsJSONBody = {
    name: "bot-ad",
    description: "ボットをウェブサイトで宣伝します。",
    options: [
      {
        type: ApplicationCommandOptionType.Subcommand,
        name: "add",
        description: "ボットを掲載します。表示内容はDeveloper Portalの説明文とアイコンです。",
        options: [
          {
            type: ApplicationCommandOptionType.User,
            name: "bot",
            description: "ボット",
            required: true,
          },
        ],
      },
    ],
  };

  public override async parseOptions(
    interaction: ChatInputCommandInteraction<CacheType>,
  ): Promise<Options> {
    return { bot: interaction.options.getUser("bot", true) };
  }

  protected override async exec(
    interaction: ChatInputCommandInteraction<CacheType>,
    { bot }: Options,
  ): Promise<InteractionReplyOptions> {
    if (!bot.bot) {
      return { content: "ボットを指定してください。", flags: [MessageFlags.Ephemeral] };
    }
    return {
      content: (await this.core.botAd.add(bot.id, interaction.user.id))
        ? "掲載しました。サイトへの反映には最大20分かかります。"
        : "このボットは既に掲載されています。",
      flags: [MessageFlags.Ephemeral],
    };
  }
}
