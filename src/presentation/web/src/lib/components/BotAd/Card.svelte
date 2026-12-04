<script lang="ts">
  /* eslint svelte/no-navigation-without-resolve: "off" */
  import DiscordIcon from "#lib/assets/icon/discord.webp";
  import Block from "#lib/components/Block.svelte";

  type Props = {
    bot: {
      botId: string;
      name: string;
      avatarUrl: string | null;
      description: string;
      tags: string[];
      verified: boolean;
      termsOfServiceUrl: string | null;
      privacyPolicyUrl: string | null;
      guildCount: number | null;
    };
  };

  const { bot }: Props = $props();
  const inviteUrl = $derived(
    `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(bot.botId)}`,
  );
</script>

<Block>
  <div class="bot-content">
    <div class="profile">
      <div>
        <img class="icon" src={bot.avatarUrl ?? DiscordIcon} alt="" />
      </div>
      <div>
        <p class="name">
          {bot.name}
          {#if bot.verified}
            <small class="verified">✓ 認証済み</small>
          {/if}
        </p>
        <p>ID: {bot.botId}</p>
        {#if bot.guildCount !== null}
          <p>導入サーバー数: {bot.guildCount.toLocaleString()}</p>
        {/if}
      </div>
    </div>
    {#if bot.tags.length}
      <div>
        {#each bot.tags as tag (tag)}
          <span class="tag">{tag}</span>
        {/each}
      </div>
    {/if}
    {#if bot.description}
      <div class="description">
        <pre>{bot.description}</pre>
      </div>
    {/if}
    {#if bot.termsOfServiceUrl || bot.privacyPolicyUrl}
      <div class="links">
        {#if bot.termsOfServiceUrl}
          <a href={bot.termsOfServiceUrl} target="_blank" rel="noopener noreferrer nofollow">
            利用規約
          </a>
        {/if}
        {#if bot.privacyPolicyUrl}
          <a href={bot.privacyPolicyUrl} target="_blank" rel="noopener noreferrer nofollow">
            プライバシーポリシー
          </a>
        {/if}
      </div>
    {/if}
    <a class="invite" href={inviteUrl} target="_blank" rel="noopener noreferrer">招待する</a>
  </div>
</Block>

<style>
  .name {
    font-weight: 700;
    line-height: 16px;
  }
  .bot-content {
    overflow: hidden;
    margin: 6px 12px;
  }
  .bot-content .icon {
    height: 65px;
    border-radius: 50%;
  }
  .bot-content .profile > div {
    display: inline-block;
  }
  .bot-content > div {
    margin: 10px 0;
  }
  .verified {
    margin-left: 4px;
    color: #57f287;
  }
  .tag {
    display: inline-block;
    margin: 0 6px 6px 0;
    padding: 3px 8px;
    border-radius: 25px;
    background-color: rgb(66, 66, 66);
    color: white;
  }
  .links a {
    margin-right: 12px;
    color: #00a8fc;
  }
  .invite {
    display: inline-block;
    padding: 6px 16px;
    border-radius: 6px;
    background: #5865f2;
    color: white;
    text-decoration: none;
  }
  p,
  pre {
    color: white;
  }
  pre {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
