import type { LayoutServerLoad } from "./$types";

// EEA + UK + Switzerland: Google requires a Google-certified (IAB TCF) CMP to serve ads there,
// so these visitors get Google's own consent message instead of our banner.
const TCF_COUNTRIES = new Set(
  "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split(
    " ",
  ),
);

export const load: LayoutServerLoad = async (e) => {
  const user = e.locals.user;
  // Set by Cloudflare in front of the tunnel; absent locally, which falls back to our banner.
  const tcfRegion = TCF_COUNTRIES.has(e.request.headers.get("cf-ipcountry") ?? "");

  // Spread so the key stays optional and pages' mock data (stories) needn't carry it.
  return { user, ...(tcfRegion && { tcfRegion }) };
};
