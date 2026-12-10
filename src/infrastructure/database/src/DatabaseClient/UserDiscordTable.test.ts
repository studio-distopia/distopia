import { describe, expect, test, vi } from "vitest";

import { UserDiscordTable } from "./UserDiscordTable";

type Prisma = ConstructorParameters<typeof UserDiscordTable>[0];

function fakePrisma() {
  let stored: Record<string, unknown> | null = null;
  const prisma = {
    userDiscord: {
      upsert: vi.fn(async ({ create }: { create: Record<string, unknown> }) => (stored = create)),
      findUnique: vi.fn(async () => stored),
    },
  };
  return { prisma: prisma as unknown as Prisma, stored: () => stored };
}

const input = { userId: "1", accessToken: "access", refreshToken: "refresh", email: "a@b.c" };

describe("UserDiscordTable", () => {
  test("stores ciphertext and reads back plaintext", async () => {
    const { prisma, stored } = fakePrisma();
    const table = new UserDiscordTable(prisma, "secret");

    await table.upsert(input);

    const raw = stored()!;
    for (const column of ["accessToken", "refreshToken", "email"] as const) {
      expect(raw[column]).toMatch(/^v1:/);
      expect(raw[column]).not.toContain(input[column]);
    }
    expect(await table.find("1")).toMatchObject(input);
  });

  test("a different key can't read the row", async () => {
    const { prisma } = fakePrisma();
    await new UserDiscordTable(prisma, "secret").upsert(input);

    await expect(new UserDiscordTable(prisma, "other").find("1")).rejects.toThrow();
  });

  test("refuses to run without a key", async () => {
    const { prisma } = fakePrisma();

    await expect(new UserDiscordTable(prisma).upsert(input)).rejects.toThrow(
      "USER_DISCORD_ENCRYPTION_KEY is required",
    );
  });

  test("still reads rows written before encryption", async () => {
    const { prisma } = fakePrisma();
    await (prisma.userDiscord.upsert as unknown as (a: unknown) => Promise<unknown>)({
      create: { ...input },
    });

    expect(await new UserDiscordTable(prisma, "secret").find("1")).toMatchObject(input);
  });
});
