import { isStaff } from "app-core/staff";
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
  subcommand: string;
  bot: User;
};

const botOption = {
  type: ApplicationCommandOptionType.User,
  name: "bot",
  description: "ボット",
  required: true,
} as const;

export class BotAdCommand extends ChatInputCommandBase<Options> {
  public override register: RESTPostAPIChatInputApplicationCommandsJSONBody = {
    name: "bot-ad",
    description: "ボットをウェブサイトで宣伝します。",
    options: [
      {
        type: ApplicationCommandOptionType.Subcommand,
        name: "add",
        description: "ボットを掲載します。表示内容はDeveloper Portalの説明文とアイコンです。",
        options: [botOption],
      },
      {
        type: ApplicationCommandOptionType.Subcommand,
        name: "remove",
        description: "ボットの掲載を取り下げます。(スタッフ専用)",
        options: [botOption],
      },
    ],
  };

  public override async parseOptions(
    interaction: ChatInputCommandInteraction<CacheType>,
  ): Promise<Options> {
    return {
      subcommand: interaction.options.getSubcommand(true),
      bot: interaction.options.getUser("bot", true),
    };
  }

  protected override async exec(
    interaction: ChatInputCommandInteraction<CacheType>,
    { subcommand, bot }: Options,
  ): Promise<InteractionReplyOptions> {
    const reply = (content: string): InteractionReplyOptions => ({
      content,
      flags: [MessageFlags.Ephemeral],
    });

    if (subcommand === "remove") {
      if (!(await isStaff(interaction.user.id))) {
        return reply("スタッフのみ実行できます。");
      }
      return reply(
        (await this.core.botAd.delete(bot.id)) ? "掲載を取り下げました。" : "掲載されていません。",
      );
    }

    if (!bot.bot) {
      return reply("ボットを指定してください。");
    }
    return reply(
      (await this.core.botAd.add(bot.id, interaction.user.id))
        ? "掲載しました。サイトへの反映には最大20分かかります。"
        : "このボットは既に掲載されています。",
    );
  }
}
