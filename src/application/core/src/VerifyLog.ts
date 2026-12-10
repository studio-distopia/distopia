import type { DatabaseClient, UserVerifyLog } from "infra-database/types";

import { FingerprintSchema, fingerprintHashes } from "./utils/fingerprint";

const DAY_MS = 24 * 60 * 60 * 1000;
// Only recent attempts count as related: shared IPs (carrier NAT, schools, households) collide
// more the further back we look, and older rows are deleted anyway.
export const VERIFY_MATCH_WINDOW_DAYS = 30;
// The privacy policy (Privacy.md 第4条/第9条) promises this retention -- change both together.
export const VERIFY_LOG_RETENTION_DAYS = 180;

// fingerprint is untrusted input from the browser (relayed by presentation-web to
// presentation-verify) -- Zod-validated as a well-formed JSON value before use; a malformed
// value is treated the same as "no fingerprint at all" rather than failing the whole
// verification attempt. Its shape beyond that is entirely up to the (optional, private)
// VerifyClientPlugin's collect() (e.g. a fingerprintjs/canvas/gpu split), this repo never
// interprets it directly. relatedUserIds is computed and frozen into the row at write time
// (not recomputed later), so each log reflects exactly who else shared at least one signal as
// of this attempt.
//
// A standalone function over `database` alone (not a method on Verify) because
// presentation-verify records results too and has no AppState to build an AppCore from.
export async function logVerifyResult(
  database: Pick<DatabaseClient, "userVerifyLog">,
  input: {
    userId: string;
    guildId: string;
    success: boolean;
    fingerprint?: unknown;
    // Keyed hashes of the IP and the OAuth2 email, computed by the caller (presentation-verify
    // holds the key) -- never raw values. infra-aip's checkVpn result is also resolved by the
    // caller; this only persists and matches, it never fetches or checks anything itself.
    ipHash?: string | null;
    emailHash?: string | null;
    isVpn?: boolean;
    isProxy?: boolean;
    isTor?: boolean;
    vpnProvider?: string | null;
  },
): Promise<UserVerifyLog> {
  const parsed =
    input.fingerprint === undefined ? undefined : FingerprintSchema.safeParse(input.fingerprint);
  const fingerprint = parsed?.success ? parsed.data : undefined;

  const { guildId, userId } = input;
  const since = new Date(Date.now() - VERIFY_MATCH_WINDOW_DAYS * DAY_MS);
  const hashes = fingerprintHashes(fingerprint);
  const relatedUserIds = hashes.length
    ? otherUserIds(
        await database.userVerifyLog.findByFingerprintHashes(guildId, hashes, since),
        userId,
      )
    : [];
  const ipHash = input.ipHash ?? null;
  const sameIpUserIds = ipHash
    ? otherUserIds(await database.userVerifyLog.findByIpHash(guildId, ipHash, since), userId)
    : [];
  const emailHash = input.emailHash ?? null;
  const sameEmailUserIds = emailHash
    ? otherUserIds(await database.userVerifyLog.findByEmailHash(guildId, emailHash, since), userId)
    : [];

  return await database.userVerifyLog.create({
    userId: input.userId,
    guildId: input.guildId,
    success: input.success,
    fingerprint,
    fingerprintHashes: hashes,
    relatedUserIds,
    ipHash,
    emailHash,
    sameIpUserIds,
    sameEmailUserIds,
    isVpn: input.isVpn ?? false,
    isProxy: input.isProxy ?? false,
    isTor: input.isTor ?? false,
    vpnProvider: input.vpnProvider ?? null,
  });
}

// Best-effort sub-account signals, all scoped to one guild: a shared fingerprint signal hash, a
// shared IP hash, or a shared email. Fingerprint matching is only as strong as whatever the
// plugin's collect() captures -- no plugin (or one that returns nothing) yields no matches.
function otherUserIds(logs: UserVerifyLog[], userId: string): string[] {
  return [...new Set(logs.map((log) => log.userId).filter((id) => id !== userId))];
}

// Run daily by feature-verify's schedule.
export async function purgeOldVerifyLogs(
  database: Pick<DatabaseClient, "userVerifyLog">,
  now = new Date(),
): Promise<number> {
  return await database.userVerifyLog.deleteOlderThan(
    new Date(now.getTime() - VERIFY_LOG_RETENTION_DAYS * DAY_MS),
  );
}
