<script lang="ts">
  import { consent, loadConsent } from "#lib/client/consent.svelte.js";
  import { initSentry } from "#lib/client/sentry.js";
  import CookieConsent from "#lib/components/CookieConsent.svelte";
  import Footer from "#lib/components/Footer.svelte";
  import Header from "#lib/components/Header.svelte";
  import { beforeNavigate } from "$app/navigation";
  import { updated } from "$app/state";
  import "../app.css";
  import { onMount, tick } from "svelte";
  import { Toaster } from "svelte-sonner";

  let { children, data } = $props();

  // After a deploy the old build's chunks are gone, so a client-side navigation from a tab
  // still running it fails to import them -- full-page navigate onto the new build instead.
  beforeNavigate(({ willUnload, to }) => {
    if (updated.current && !willUnload && to?.url) {
      location.href = to.url.href;
    }
  });

  onMount(() => loadConsent(data.tcfRegion === true));

  // Nothing third-party loads before the visitor chooses. A later change of choice reloads the
  // page (consent.svelte.ts), so each effect below runs at most once per page load.
  $effect(() => {
    if (consent.sentry) initSentry();
  });

  $effect(() => {
    if (consent.choice !== "granted") return;
    // partytown only scans text/partytown scripts at startup; ptupdate picks up the GA ones
    // rendered below once consent flips.
    tick().then(() => window.dispatchEvent(new CustomEvent("ptupdate")));
  });

  // TCF visitors need the AdSense tag up front: it is what shows Google's CMP, and it reads the
  // TCF consent itself. Everyone else gets it after our banner, non-personalized on refusal.
  // AdSense auto ads inject nodes into the page; loading it before hydration makes Svelte's
  // hydration walk those foreign nodes and throw (HierarchyRequestError on appendChild).
  let adsLoaded = false;
  $effect(() => {
    if (adsLoaded || !consent.loaded || (!consent.tcf && consent.choice === null)) return;
    adsLoaded = true;
    if (!consent.tcf && consent.choice === "denied") {
      const w = window as unknown as {
        adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
      };
      (w.adsbygoogle ??= []).requestNonPersonalizedAds = 1;
    }
    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src =
      "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9010324670720699";
    document.head.append(script);
  });
</script>

<Toaster richColors />
<svelte:head>
  <script>
    // partytown.js defaults to its debug (unminified) build unless `debug` is explicitly false --
    // "%partytown.debug%" (quoted so this stays valid, parseable JS) is replaced with the real
    // boolean literal in hooks.server.ts, so production doesn't ship the debug build to visitors.
    window.partytown = { forward: ["dataLayer.push"], debug: "%partytown.debug%" };
  </script>
  <script src="/~partytown/partytown.js?v=%partytown.version%"></script>
  {#if consent.choice === "granted"}
    <script
      type="text/partytown"
      src="https://www.googletagmanager.com/gtag/js?id=G-XZSXC8MQPZ"
    ></script>
    <script type="text/partytown">
      window.dataLayer = window.dataLayer || [];
      function gtag() {
        dataLayer.push(arguments);
      }
      gtag("js", new Date());

      gtag("config", "G-XZSXC8MQPZ");
    </script>
  {/if}
</svelte:head>

<Header userData={data.user} />
<main>
  {@render children()}
</main>
<Footer />
<CookieConsent />

<style>
  main {
    min-height: 90vh;
  }
</style>
