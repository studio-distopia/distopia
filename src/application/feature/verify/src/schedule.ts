import { purgeOldVerifyLogs } from "app-core/VerifyLog";
import type { ScheduleFeature } from "app-schedule/feature";

const feature: ScheduleFeature = {
  // Once a day (node-cron uses the container clock: 19:00 UTC = 04:00 JST).
  "0 19 * * *": [
    async (core) => {
      const deleted = await purgeOldVerifyLogs(core.state.database);
      console.log(`[verify] purged ${deleted} expired verify log(s)`);
    },
  ],
};

export default feature;
