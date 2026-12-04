<script lang="ts" module>
  import Page from "../../../routes/bots/+page.svelte";
  import { defineMeta } from "@storybook/addon-svelte-csf";
  import type { SafeUrl } from "infra-http";

  type Bot = {
    botId: string;
    name: string;
    avatarUrl: string | null;
    description: string;
    tags: string[];
    verified: boolean;
    termsOfServiceUrl: SafeUrl | null;
    privacyPolicyUrl: SafeUrl | null;
    guildCount: number | null;
  };

  const mockBots: Bot[] = [
    {
      botId: "111111111111111111",
      name: "認証済みボット",
      avatarUrl: null,
      description:
        "読み上げ・ランキング・認証をまとめて提供する多機能ボットです。\n/help で使い方を確認できます。",
      tags: ["読み上げ", "ランキング", "認証"],
      verified: true,
      termsOfServiceUrl: "https://example.com/terms" as SafeUrl,
      privacyPolicyUrl: "https://example.com/privacy" as SafeUrl,
      guildCount: 12345,
    },
    {
      botId: "222222222222222222",
      name: "自作ボット",
      avatarUrl: null,
      description: "個人で開発している小さなボットです。",
      tags: [],
      verified: false,
      termsOfServiceUrl: null,
      privacyPolicyUrl: null,
      guildCount: null,
    },
    {
      botId: "333333333333333333",
      name: "説明なしボット",
      avatarUrl: null,
      description: "",
      tags: [],
      verified: false,
      termsOfServiceUrl: "https://example.com/terms" as SafeUrl,
      privacyPolicyUrl: null,
      guildCount: null,
    },
  ];

  const { Story } = defineMeta({
    title: "Pages/Bots",
    component: Page,
  });
</script>

<Story name="ボット一覧" args={{ data: { bots: mockBots, user: null } }} />

<Story name="ボットなし" args={{ data: { bots: [], user: null } }} />
