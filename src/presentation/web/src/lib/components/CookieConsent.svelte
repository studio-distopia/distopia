<script lang="ts">
  import { consent, setConsent } from "#lib/client/consent.svelte.js";
  import { resolve } from "$app/paths";
</script>

{#if consent.loaded && consent.bannerOpen}
  <section aria-labelledby="cookie-consent-title">
    <h2 id="cookie-consent-title">Cookieの利用について</h2>
    <p>
      同意いただくと、アクセス解析（Google Analytics）、興味・関心に基づく広告（Google
      AdSense）、エラー調査（Sentry）のために外部サービスへ情報を送信します。
    </p>
    <p>
      拒否した場合でも、サイト運営のため非パーソナライズ広告は表示されます。その際も広告の表示回数の制限や不正防止のためにCookieが使用されることがあります。
    </p>
    <p>
      <a href={resolve("/privacy")}>プライバシーポリシー</a>
      ／ 選択はフッターの「Cookie設定」からいつでも変更できます。
    </p>
    <div class="actions">
      <button type="button" onclick={() => setConsent("denied")}>拒否する</button>
      <button type="button" onclick={() => setConsent("granted")}>同意する</button>
    </div>
  </section>
{/if}

<style>
  section {
    position: fixed;
    right: 16px;
    bottom: 16px;
    left: 16px;
    z-index: 35;
    max-width: 560px;
    margin-left: auto;
    padding: 18px 20px;
    border: 1px solid rgb(66, 66, 66);
    border-radius: 10px;
    background-color: var(--surface-color);
    box-shadow: 0 8px 24px rgb(0 0 0 / 40%);
    color: rgb(207, 207, 207);
    font-size: 14px;
    line-height: 1.6;
  }
  h2 {
    margin-bottom: 6px;
    color: white;
    font-family: "Inter", sans-serif;
    font-size: 16px;
    font-weight: 700;
  }
  p + p {
    margin-top: 6px;
  }
  a {
    color: rgb(88, 212, 228);
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 14px;
  }
  /* Both choices share one style on purpose: neither option may be visually nudged. */
  button {
    padding: 8px 18px;
    border: 1px solid rgb(66, 66, 66);
    border-radius: 25px;
    background-color: var(--body-background-color);
    color: white;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 0.15s;
  }
  button:hover,
  button:focus-visible {
    background-color: #5865f2;
  }
  @media (max-width: 480px) {
    section {
      right: 8px;
      bottom: 8px;
      left: 8px;
    }
    .actions button {
      flex: 1;
    }
  }
</style>
