const STORAGE_KEY = "cookie-consent";
const THIRD_PARTY_COOKIE_PREFIXES = ["_ga", "_gid", "__gads", "__gpi", "__eoi"];
const SENTRY_REPLAY_SESSION_KEY = "sentryReplaySession";
// IAB Global Vendor List id of Google Advertising Products (covers Google Analytics too).
const GOOGLE_TCF_VENDOR_ID = 755;
// TCF purposes 1 (store/access device info) and 10 (develop and improve services), collected as
// *publisher* purposes: Sentry isn't a TCF vendor, it processes errors on this site's behalf.
const SENTRY_PUBLISHER_PURPOSES = [1, 10];

export type ConsentChoice = "granted" | "denied";

type TcData = {
  gdprApplies?: boolean;
  eventStatus: "tcloaded" | "cmpuishown" | "useractioncomplete";
  purpose: { consents: Record<number, boolean> };
  vendor: { consents: Record<number, boolean> };
  publisher: { consents: Record<number, boolean> };
};
type GoogleFcWindow = {
  googlefc?: {
    callbackQueue?: Record<string, () => void>[];
    showRevocationMessage?: () => void;
  };
  __tcfapi?: (
    command: "addEventListener",
    version: number,
    callback: (tcData: TcData, success: boolean) => void,
  ) => void;
};

// `loaded` stays false during SSR and until the stored choice is read, so the banner never
// flashes for visitors who already chose. `tcf` visitors choose in Google's CMP instead.
export const consent = $state<{
  choice: ConsentChoice | null;
  loaded: boolean;
  bannerOpen: boolean;
  tcf: boolean;
  sentry: boolean;
}>({ choice: null, loaded: false, bannerOpen: false, tcf: false, sentry: false });

function readStoredChoice(): ConsentChoice | null {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "granted" || stored === "denied" ? stored : null;
}

export function loadConsent(tcfRegion: boolean) {
  consent.tcf = tcfRegion;
  consent.loaded = true;
  if (tcfRegion) {
    watchTcfConsent();
    return;
  }
  consent.choice = readStoredChoice();
  consent.sentry = consent.choice === "granted";
  consent.bannerOpen = consent.choice === null;
}

// Google's CMP ships inside the AdSense tag once a GDPR message is published in AdSense's
// "Privacy & messaging"; googlefc.callbackQueue is its documented hook for reading the result.
function watchTcfConsent() {
  const w = window as unknown as GoogleFcWindow;
  w.googlefc ??= {};
  (w.googlefc.callbackQueue ??= []).push({
    CONSENT_DATA_READY: () =>
      w.__tcfapi?.("addEventListener", 2.2, (tcData, success) => {
        if (!success || tcData.eventStatus === "cmpuishown") return;
        const applies = tcData.gdprApplies === true;
        const google =
          applies &&
          tcData.purpose.consents[1] === true &&
          tcData.vendor.consents[GOOGLE_TCF_VENDOR_ID] === true;
        const sentry =
          applies &&
          SENTRY_PUBLISHER_PURPOSES.every((id) => tcData.publisher.consents[id] === true);
        applyChoice(google ? "granted" : "denied", sentry);
      }),
  });
}

function applyChoice(choice: ConsentChoice, sentry: boolean) {
  const previous = { choice: consent.choice, sentry: consent.sentry };
  consent.choice = choice;
  consent.sentry = sentry;
  consent.bannerOpen = false;
  if (previous.choice === null) return;
  if (previous.choice === choice && previous.sentry === sentry) return;
  if (previous.choice === "granted" || previous.sentry) clearConsentedStorage();
  // Already-loaded GA/AdSense/Sentry can't be reconfigured in place.
  location.reload();
}

export function setConsent(choice: ConsentChoice) {
  localStorage.setItem(STORAGE_KEY, choice);
  applyChoice(choice, choice === "granted");
}

export function openConsentSettings() {
  if (consent.tcf) {
    (window as unknown as GoogleFcWindow).googlefc?.showRevocationMessage?.();
  } else {
    consent.bannerOpen = true;
  }
}

function clearConsentedStorage() {
  sessionStorage.removeItem(SENTRY_REPLAY_SESSION_KEY);
  const domains = ["", location.hostname, `.${location.hostname.split(".").slice(-2).join(".")}`];
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (!THIRD_PARTY_COOKIE_PREFIXES.some((prefix) => name.startsWith(prefix))) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; max-age=0; path=/${domain ? `; domain=${domain}` : ""}`;
    }
  }
}
