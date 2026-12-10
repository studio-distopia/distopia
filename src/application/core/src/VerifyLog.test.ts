import type { DatabaseClient, UserVerifyLog } from "infra-database/types";
import { describe, expect, test, vi } from "vitest";

import { logVerifyResult, purgeOldVerifyLogs, VERIFY_MATCH_WINDOW_DAYS } from "./VerifyLog";

function fakeState(existing: UserVerifyLog[]) {
  const create = vi.fn(
    async (input: Partial<UserVerifyLog>) => ({ id: 1, ...input }) as UserVerifyLog,
  );
  const findByFingerprintHashes = vi.fn(
    async (_guildId: string, _hashes: string[], _since: Date) => existing,
  );
  const findByIpHash = vi.fn(async (_guildId: string, _ipHash: string, _since: Date) => existing);
  const findByEmailHash = vi.fn(
    async (_guildId: string, _emailHash: string, _since: Date) => existing,
  );
  const deleteOlderThan = vi.fn(async (_before: Date) => 3);
  const database = {
    userVerifyLog: {
      create,
      findByFingerprintHashes,
      findByIpHash,
      findByEmailHash,
      deleteOlderThan,
    },
  } as unknown as Pick<DatabaseClient, "userVerifyLog">;
  return {
    database,
    create,
    findByFingerprintHashes,
    findByIpHash,
    findByEmailHash,
    deleteOlderThan,
  };
}

describe("logVerifyResult", () => {
  test("stores no related users when fingerprint is absent", async () => {
    const { database, create } = fakeState([]);
    await logVerifyResult(database, { userId: "u1", guildId: "g1", success: true });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        fingerprint: undefined,
        fingerprintHashes: [],
        relatedUserIds: [],
        sameIpUserIds: [],
        sameEmailUserIds: [],
      }),
    );
  });

  test("flags other users who share at least one fingerprint signal, excluding self", async () => {
    const existing = [
      { userId: "u2" },
      { userId: "u3" },
      { userId: "u1" }, // the requester's own prior attempt
    ] as UserVerifyLog[];
    const { database, create, findByFingerprintHashes } = fakeState(existing);

    await logVerifyResult(database, {
      userId: "u1",
      guildId: "g1",
      success: true,
      fingerprint: { fingerprintjs: "a", canvas: "b", gpu: "c" },
    });

    expect(findByFingerprintHashes).toHaveBeenCalledWith("g1", expect.any(Array), expect.any(Date));
    const [, hashesArg] = findByFingerprintHashes.mock.calls[0]!;
    expect(hashesArg).toHaveLength(3);

    const [input] = create.mock.calls[0]!;
    const stored = input as { relatedUserIds: string[]; fingerprintHashes: string[] };
    expect(stored.fingerprintHashes).toHaveLength(3);
    expect(stored.relatedUserIds).toEqual(expect.arrayContaining(["u2", "u3"]));
    expect(stored.relatedUserIds).not.toContain("u1");
  });

  test("flags other recent users who share the IP or email hash, excluding self", async () => {
    const existing = [{ userId: "u2" }, { userId: "u1" }] as UserVerifyLog[];
    const { database, create, findByIpHash, findByEmailHash } = fakeState(existing);
    const before = Date.now();

    await logVerifyResult(database, {
      userId: "u1",
      guildId: "g1",
      success: true,
      ipHash: "ih",
      emailHash: "eh",
    });

    expect(findByIpHash).toHaveBeenCalledWith("g1", "ih", expect.any(Date));
    expect(findByEmailHash).toHaveBeenCalledWith("g1", "eh", expect.any(Date));
    const since = findByIpHash.mock.calls[0]![2];
    const windowMs = VERIFY_MATCH_WINDOW_DAYS * 24 * 60 * 60 * 1000;
    expect(before - since.getTime()).toBeGreaterThanOrEqual(windowMs - 1000);
    expect(before - since.getTime()).toBeLessThanOrEqual(windowMs + 1000);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        ipHash: "ih",
        emailHash: "eh",
        sameIpUserIds: ["u2"],
        sameEmailUserIds: ["u2"],
      }),
    );
  });

  test("purges rows older than the 180-day retention", async () => {
    const { database, deleteOlderThan } = fakeState([]);

    expect(await purgeOldVerifyLogs(database, new Date("2026-07-01T00:00:00Z"))).toBe(3);
    expect(deleteOlderThan).toHaveBeenCalledWith(new Date("2026-01-02T00:00:00Z"));
  });
});
