<script lang="ts">
  import { verifyGuild } from "#lib/client/verify.js";
  import Block from "#lib/components/Block.svelte";
  import Icon from "#lib/components/Guild/Icon.svelte";
  import Meta from "#lib/components/Meta.svelte";
  import Title from "#lib/components/Title.svelte";
  import { PUBLIC_TURNSTILE_SITE_KEY } from "$app/env/public";
  import { resolve } from "$app/paths";
  import { onMount } from "svelte";

  type Turnstile = {
    render(
      container: HTMLElement | undefined,
      options: {
        sitekey: string;
        size?: "normal" | "compact";
        callback: (token: string) => void;
      },
    ): void;
    reset(container?: HTMLElement): void;
  };

  const { data } = $props();
  const { guildId, guildName, clientPlugin } = $derived(data);

  const title = $derived(`「${guildName}」のメンバー認証`);
  const description = "下のボックスを確認して認証を完了してください。";

  let widgetContainer = $state<HTMLDivElement>();
  let turnstileToken = $state<string | null>(null);
  let verifying = $state(false);
  let verified = $state(false);

  onMount(() => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const turnstile = (window as unknown as { turnstile?: Turnstile }).turnstile;
      turnstile?.render(widgetContainer, {
        sitekey: PUBLIC_TURNSTILE_SITE_KEY ?? "",
        size: window.matchMedia("(max-width: 400px)").matches ? "compact" : "normal",
        callback: (token: string) => {
          turnstileToken = token;
        },
      });
    };
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  });

  async function submit() {
    if (!turnstileToken) {
      return;
    }
    verifying = true;
    try {
      verified = await verifyGuild(guildId, turnstileToken, clientPlugin);
    } catch {
      verified = false;
    } finally {
      verifying = false;
    }
    if (!verified) {
      // A Turnstile token is single-use -- without this, every retry after a failure keeps
      // sending the same already-used token and fails Turnstile validation again, forcing a
      // full page reload to get a fresh one.
      turnstileToken = null;
      (window as unknown as { turnstile?: Turnstile }).turnstile?.reset(widgetContainer);
    }
  }

  const privacyHref = resolve("/privacy");
</script>

<Meta {title} {description} />

<Block>
  <div class="center">
    <div class="icon">
      <Icon iconUrl={data.iconUrl} width="100%" height="100%" />
    </div>
    <Title content={title} />
    {#if verified}
      <p>認証が完了しました。サーバーに戻ってご利用ください。</p>
    {:else}
      <p>{description}</p>
      <div bind:this={widgetContainer}></div>
      <button class="verify-button" disabled={!turnstileToken || verifying} onclick={submit}>
        {verifying ? "確認中..." : "認証する"}
      </button>
      <!-- Shown before the click on purpose: performing verification is what the privacy
           policy treats as consent to sharing the result with this server's admins. -->
      <div class="notice">
        <p>
          「認証する」を押すと、不正なアカウント検知のため、メールアドレス・IPアドレス・端末の情報を取得します。判定結果（サブアカウントの可能性と、その理由「IPが一緒です」等）はこのサーバーの管理者に共有されますが、メールアドレスやIPアドレスそのものは共有されません。
        </p>
        <p>
          <a href={privacyHref}>プライバシーポリシー</a>（第4条）に同意のうえ、お進みください。
        </p>
      </div>
    {/if}
  </div>
</Block>

<style>
  .icon {
    width: 120px;
    height: 120px;
  }

  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    text-align: center;
  }

  /* Matches the header's Login pill: the one action this page exists for. */
  .verify-button {
    min-width: 160px;
    padding: 10px 28px;
    border: none;
    border-radius: 25px;
    background-color: #5865f2;
    color: white;
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 0.15s;
  }
  .verify-button:hover:not(:disabled) {
    background-color: #4752c4;
  }
  .verify-button:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  .notice {
    max-width: 520px;
    color: rgb(170, 170, 170);
    font-size: 13px;
    line-height: 1.6;
  }
  .notice p + p {
    margin-top: 4px;
  }
  .notice a {
    color: rgb(88, 212, 228);
  }
</style>
