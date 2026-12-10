import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import type { UserDiscordUpsertInput } from "../types";
import { Base } from "./Base";

const CIPHERTEXT_PREFIX = "v1:";
const IV_BYTES = 12;
const TAG_BYTES = 16;

type SecretColumns = { accessToken: string; refreshToken: string; email?: string | null };

export class UserDiscordTable extends Base {
  private readonly key: Buffer | null;

  // Processes that never touch this table (presentation-bot) pass no secret; using the table
  // without one throws instead of silently reading or writing plaintext.
  constructor(prisma: ConstructorParameters<typeof Base>[0], secret?: string) {
    super(prisma);
    this.key = secret ? createHash("sha256").update(secret).digest() : null;
  }

  private requireKey(): Buffer {
    if (!this.key) {
      throw new Error("USER_DISCORD_ENCRYPTION_KEY is required");
    }
    return this.key;
  }

  private encrypt(plaintext: string): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv("aes-256-gcm", this.requireKey(), iv);
    const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    return CIPHERTEXT_PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
  }

  private decrypt(stored: string): string {
    // Rows written before encryption existed. updateTokens rewrites every surviving row within
    // its 6-day refresh cycle, so this branch can go once that has run after the rollout.
    if (!stored.startsWith(CIPHERTEXT_PREFIX)) {
      return stored;
    }
    const raw = Buffer.from(stored.slice(CIPHERTEXT_PREFIX.length), "base64");
    const decipher = createDecipheriv("aes-256-gcm", this.requireKey(), raw.subarray(0, IV_BYTES));
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([
      decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)),
      decipher.final(),
    ]).toString("utf8");
  }

  private seal<T extends SecretColumns>(row: T): T {
    return {
      ...row,
      accessToken: this.encrypt(row.accessToken),
      refreshToken: this.encrypt(row.refreshToken),
      // undefined leaves the stored email untouched on update; null clears it.
      email: row.email == null ? row.email : this.encrypt(row.email),
    };
  }

  private open<T extends SecretColumns>(row: T): T {
    return {
      ...row,
      accessToken: this.decrypt(row.accessToken),
      refreshToken: this.decrypt(row.refreshToken),
      email: row.email == null ? row.email : this.decrypt(row.email),
    };
  }

  public async find(userId: string) {
    const row = await this.prisma.userDiscord.findUnique({ where: { userId } });
    return row && this.open(row);
  }

  public async findAll() {
    return (await this.prisma.userDiscord.findMany()).map((row) => this.open(row));
  }

  public async upsert(input: UserDiscordUpsertInput) {
    const sealed = this.seal(input);
    return await this.prisma.userDiscord.upsert({
      where: { userId: input.userId },
      update: sealed,
      create: sealed,
    });
  }

  public async upsertAll(inputs: UserDiscordUpsertInput[]) {
    // Sort by userId so concurrent batches always acquire row locks in the
    // same order, avoiding Postgres deadlocks (40P01).
    const sorted = [...inputs].sort((a, b) => a.userId.localeCompare(b.userId));
    return await this.prisma.$transaction(
      sorted.map((value) => {
        const sealed = this.seal(value);
        return this.prisma.userDiscord.upsert({
          where: { userId: value.userId },
          update: sealed,
          create: sealed,
        });
      }),
    );
  }

  // Raw SQL on purpose: a Prisma update would also bump @updatedAt, which updateTokens reads as
  // "tokens last refreshed" -- bumping it here would let the access token expire unrefreshed.
  public async markSeen(userId: string) {
    await this.prisma
      .$executeRaw`UPDATE "UserDiscord" SET "lastSeenAt" = now() WHERE "userId" = ${userId}`;
  }

  public async delete(userId: string) {
    return await this.prisma.userDiscord.delete({ where: { userId } });
  }

  public async deleteAll(userIds: string[]) {
    // Sort by userId so concurrent batches always acquire row locks in the
    // same order, avoiding Postgres deadlocks (40P01).
    const sorted = [...userIds].sort((a, b) => a.localeCompare(b));
    return await this.prisma.$transaction(
      sorted.map((userId) => this.prisma.userDiscord.delete({ where: { userId } })),
    );
  }
}
