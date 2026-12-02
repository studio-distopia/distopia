import { core } from "#lib/server/core.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
  return { bots: core.botAd.sortedDatas };
};
