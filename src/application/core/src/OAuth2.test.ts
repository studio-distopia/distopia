import type { UserDiscord } from "infra-database/types";
import { describe, expect, test, vi } from "vitest";

import type { AppState } from "./AppState";
import type { Guild } from "./Guild";
import { OAUTH2_INACTIVE_DAYS, OAuth2 } from "./OAuth2";

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

const row = (userId: string, lastSeenDaysAgo: number, updatedDaysAgo = 0): UserDiscord => ({
  userId,
  accessToken: `access-${userId}`,
  refreshToken: `refresh-${userId}`,
  email: `${userId}@example.com`,
  updatedAt: daysAgo(updatedDaysAgo),
  lastSeenAt: daysAgo(lastSeenDaysAgo),
});

function setup(rows: UserDiscord[], revokeToken = vi.fn().mockResolvedValue(undefined)) {
  const userDiscord = {
    findAll: vi.fn().mockResolvedValue(rows),
    upsertAll: vi.fn(),
    deleteAll: vi.fn(),
  };
  const resetAccessToken = vi
    .fn()
    .mockResolvedValue({ accessToken: "new-access", refreshToken: "new-refresh" });
  const state = {
    database: { userDiscord },
    discord: { oauth2: { revokeToken, resetAccessToken } },
  } as unknown as AppState;
  return { oauth2: new OAuth2(state, {} as Guild), userDiscord, revokeToken, resetAccessToken };
}

describe("updateTokens", () => {
  test("revokes and deletes users inactive past the window, leaves active ones", async () => {
    const { oauth2, userDiscord, revokeToken } = setup([
      row("stale", OAUTH2_INACTIVE_DAYS + 1),
      row("active", 1),
    ]);

    await oauth2.updateTokens();

    expect(revokeToken).toHaveBeenCalledExactlyOnceWith("refresh-stale");
    expect(userDiscord.deleteAll).toHaveBeenCalledWith(["stale"]);
  });

  test("keeps the row when the revoke fails, so the next run retries", async () => {
    const { oauth2, userDiscord } = setup(
      [row("stale", OAUTH2_INACTIVE_DAYS + 1)],
      vi.fn().mockRejectedValue(new Error("503")),
    );

    await oauth2.updateTokens();

    expect(userDiscord.deleteAll).toHaveBeenCalledWith([]);
  });

  test("refreshes due tokens and carries the email over", async () => {
    const { oauth2, userDiscord, revokeToken } = setup([row("due", 1, 7)]);

    await oauth2.updateTokens();

    expect(revokeToken).not.toHaveBeenCalled();
    expect(userDiscord.upsertAll).toHaveBeenCalledWith([
      {
        userId: "due",
        accessToken: "new-access",
        refreshToken: "new-refresh",
        email: "due@example.com",
      },
    ]);
  });
});
