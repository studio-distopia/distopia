import { afterEach, describe, expect, it, vi, type MockedFunction } from "vitest";

vi.mock("infra-http", async (importOriginal) => {
  const actual = await importOriginal<typeof import("infra-http")>();
  return { ...actual, safeFetchForDiscord: vi.fn() };
});

import { safeFetchForDiscord } from "infra-http";

import { ApplicationController } from "./ApplicationController";

const mock = safeFetchForDiscord as MockedFunction<typeof safeFetchForDiscord>;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

const controller = new ApplicationController("bot");

afterEach(() => vi.clearAllMocks());

describe("ApplicationController", () => {
  it("adds the guild count for verified bots and drops non-http links", async () => {
    mock
      .mockResolvedValueOnce(
        json(200, {
          description: "d",
          tags: ["fun"],
          is_verified: true,
          terms_of_service_url: "javascript:alert(1)",
          privacy_policy_url: "https://example.com/privacy",
        }),
      )
      .mockResolvedValueOnce(json(200, { directory_entry: { guild_count: 42 } }));

    expect(await controller.fetch("1")).toEqual({
      description: "d",
      tags: ["fun"],
      verified: true,
      termsOfServiceUrl: null,
      privacyPolicyUrl: "https://example.com/privacy",
      guildCount: 42,
    });
    expect(mock.mock.calls[1]![1]).toEqual({ headers: { Authorization: "Bot bot" } });
  });

  it("skips the directory lookup for unverified bots", async () => {
    mock.mockResolvedValueOnce(json(200, { description: "d" }));

    expect(await controller.fetch("1")).toMatchObject({ verified: false, guildCount: null });
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("returns null when the application is unknown", async () => {
    mock.mockResolvedValueOnce(json(404, { code: 10002 }));

    expect(await controller.fetch("1")).toBeNull();
  });
});
