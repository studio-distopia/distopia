<script lang="ts">
  import Card from "#lib/components/BotAd/Card.svelte";
  import CardLayout from "#lib/components/Layout/CardLayout.svelte";
  import Meta from "#lib/components/Meta.svelte";

  const { data } = $props();
  const { bots } = $derived(data);
</script>

<Meta
  title="ボット宣伝"
  description={[
    "Distopiaを通して自作ボットを宣伝できます。",
    "/bot-ad add コマンドから掲載できます。",
  ].join("")}
/>

<CardLayout>
  {#each bots as bot (bot.botId)}
    <Card {bot} />
  {/each}
</CardLayout>
