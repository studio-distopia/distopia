import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  MessagePayload,
  PermissionFlagsBits,
  type CacheType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type RESTPostAPIChatInputApplicationCommandsJSONBody,
} from "discord.js";
import { ChatInputCommandBase } from "presentation-bot-kit/base/ChatInputCommandBase";
import { codeBlock } from "presentation-bot-kit/codeblock";
import { validator, type ValidateResult } from "presentation-bot-kit/validator";
import z from "zod";

import { SystemStatus } from "./SystemStatus";

const OptionsSchema = z.object({
  subCommand: z.string(),
  botAd: z
    .object({
      botId: z.string(),
      visibility: z.enum(["pub", "private"]),
    })
    .nullable(),
});

type Options = z.infer<typeof OptionsSchema>;

export class OwnerCommand extends ChatInputCommandBase<Options> {
  public override register: RESTPostAPIChatInputApplicationCommandsJSONBody = {
    name: "owner",
    description: "only owner",
    default_member_permissions: PermissionFlagsBits.Administrator.toString(),
    options: [
      {
        type: ApplicationCommandOptionType.Subcommand,
        name: "ranking",
        description: "ランキングパネルを置く",
      },
      {
        type: ApplicationCommandOptionType.Subcommand,
        name: "status",
        description: "ステータスパネルを閲覧",
      },
      {
        type: ApplicationCommandOptionType.Subcommand,
        name: "bot-ad",
        description: "ボット掲載の公開状態を変更",
        options: [
          {
            type: ApplicationCommandOptionType.User,
            name: "bot",
            description: "ボット",
            required: true,
          },
          {
            type: ApplicationCommandOptionType.String,
            name: "visibility",
            description: "公開状態",
            required: true,
            choices: [
              { name: "公開", value: "pub" },
              { name: "非公開", value: "private" },
            ],
          },
        ],
      },
    ],
  };
  public override availableGuildId: string | null = this.core.state.homeServerId;

  public override async parseOptions(
    interaction: ChatInputCommandInteraction<CacheType>,
  ): Promise<ValidateResult<Options>> {
    const subCommand = interaction.options.getSubcommand();
    const botAd =
      subCommand === "bot-ad"
        ? {
            botId: interaction.options.getUser("bot", true).id,
            visibility: interaction.options.getString("visibility", true),
          }
        : null;
    return await validator({ subCommand, botAd }, OptionsSchema);
  }

  public override async exec(
    interaction: ChatInputCommandInteraction<CacheType>,
    options: Options,
  ): Promise<string | InteractionReplyOptions | MessagePayload> {
    const { subCommand, botAd } = options;

    if (interaction.user.id !== this.core.state.owner.id) {
      return { content: "権限がありません", flags: [MessageFlags.Ephemeral] };
    }

    if (subCommand === "ranking") {
      const embed = new EmbedBuilder()
        .setTitle("ランキングパネルを設置します")
        .setDescription("何を設置するか選んでください")
        .setColor("Gold");

      const levelButton = new ButtonBuilder()
        .setCustomId("panelRankingLevel")
        .setLabel("レベル")
        .setStyle(ButtonStyle.Primary);
      const rateButton = new ButtonBuilder()
        .setCustomId("panelRankingRate")
        .setLabel("アクティブレート")
        .setStyle(ButtonStyle.Primary);
      const userBumpButton = new ButtonBuilder()
        .setCustomId("panelRankingUserBump")
        .setLabel("ユーザーBump")
        .setStyle(ButtonStyle.Primary);

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        levelButton,
        rateButton,
        userBumpButton,
      );

      return { embeds: [embed], components: [row], flags: [MessageFlags.Ephemeral] };
    } else if (subCommand === "status") {
      const cpuPercent = await SystemStatus.getCpuUsagePercent();
      const memoryUsageSummary = SystemStatus.getMemoryUsageSummary();
      const deployedCommitHash = SystemStatus.getDeployedCommitHash();

      const embed = new EmbedBuilder()
        .setColor("Gold")
        .setTitle("📊 ステータス")
        .addFields(
          {
            name: "🏓 WebSocket Ping",
            value: await codeBlock(`${interaction.client.ws.ping}ms`),
            inline: true,
          },
          {
            name: "⚙️ CPU使用率",
            value: await codeBlock(`${cpuPercent}%`),
            inline: true,
          },
          {
            name: "🧠 メモリ使用量",
            value: await codeBlock(memoryUsageSummary),
            inline: false,
          },
          {
            name: "🔖 デプロイ中のcommit",
            value: await codeBlock(deployedCommitHash),
            inline: false,
          },
        );
      return {
        embeds: [embed],
        flags: [MessageFlags.Ephemeral],
      } satisfies InteractionReplyOptions;
    } else if (subCommand === "bot-ad" && botAd) {
      return {
        content: (await this.core.botAd.setVisibility(botAd.botId, botAd.visibility))
          ? "公開状態を変更しました。サイトへの反映には最大20分かかります。"
          : "掲載されていません。",
        flags: [MessageFlags.Ephemeral],
      };
    } else {
      return { content: "コマンドが見つかりませんでした", flags: [MessageFlags.Ephemeral] };
    }
  }
}
