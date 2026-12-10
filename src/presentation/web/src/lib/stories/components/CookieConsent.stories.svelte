<script lang="ts" module>
  import { mockGuildCards } from "../../../mocks/data";
  import HomePage from "../../../routes/+page.svelte";
  import { consent } from "../../client/consent.svelte";
  import CookieConsent from "../../components/CookieConsent.svelte";
  import Footer from "../../components/Footer.svelte";
  import Header from "../../components/Header.svelte";
  import { defineMeta } from "@storybook/addon-svelte-csf";

  const homeGuilds = mockGuildCards.map(({ iconUrl, ...rest }) => ({
    ...rest,
    iconUrl: iconUrl ?? undefined,
  }));

  // Our own banner only (non-EEA visitors). Forces the "no choice made yet" state regardless
  // of what an earlier click stored, so every story opens with the banner visible.
  function showBanner() {
    consent.tcf = false;
    consent.choice = null;
    consent.sentry = false;
    consent.loaded = true;
    consent.bannerOpen = true;
  }

  const { Story } = defineMeta({
    title: "Components/CookieConsent",
    component: CookieConsent,
    beforeEach: showBanner,
  });
</script>

<Story name="バナー単体" exportName="BannerOnly" />

{#snippet homeWithBanner()}
  <Header userData={null} />
  <main style="min-height: 90vh">
    <HomePage data={{ user: null, latestGuilds: homeGuilds, activeGuilds: [...homeGuilds] }} />
  </main>
  <Footer />
  <CookieConsent />
{/snippet}

<Story
  name="メインページ閲覧時"
  exportName="HomePageView"
  asChild
  parameters={{ layout: "fullscreen" }}
>
  {@render homeWithBanner()}
</Story>

<Story
  name="メインページ閲覧時（スマホ）"
  exportName="HomePageViewMobile"
  asChild
  parameters={{ layout: "fullscreen" }}
  globals={{ viewport: { value: "mobile1" } }}
>
  {@render homeWithBanner()}
</Story>
