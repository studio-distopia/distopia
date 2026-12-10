import { JWT_SECRET } from "$app/env/private";
import { core } from "./core";
import type { JWTAlg } from "infra-database/types";
import jwt from "jsonwebtoken";
import { z } from "zod";

export type Value = {
  alg: JWTAlg;
  key: Buffer;
  createdAt: Date;
};

export const JWTPayloadSchema = z.object({
  userId: z.string(),
});

export type JWTPayload = z.infer<typeof JWTPayloadSchema>;

export type VerifyResult = {
  payload: JWTPayload | null;
  newToken?: string;
};

const fourteenDays = 14 * 24 * 60 * 60 * 1000;

/**
 * HMAC key for a session JWT: the env-only `JWT_SECRET`, then the rotating server-wide key and
 * the user's own verify key (both stored in the DB). Leading with a secret the DB never holds
 * means a DB or backup leak alone can't forge sessions. Checked here rather than at startup so
 * `vite build` can import this module without the secret; an unset one fails every sign/verify.
 */
export function signingKey(serverKey: Uint8Array, userVerifyKey: Uint8Array): Buffer {
  if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is required");
  }
  return Buffer.concat([Buffer.from(JWT_SECRET), serverKey, userVerifyKey]);
}

/**
 * Signs and verifies session JWTs. Each token is HMAC'd with `signingKey`,
 * which includes the target user's own "verify key" (`core.jwt`), so rotating
 * a single user's verify key invalidates only that user's outstanding tokens,
 * not everyone's.
 *
 * `verify()` also silently re-signs (rotates) a payload into a fresh
 * 8-week token whenever the presented one is within 14 days of expiry;
 * callers should persist `VerifyResult.newToken` when present.
 */
export class JWTClient {
  constructor() {
    core.jwt.importDB();
  }

  public async sign(payload: JWTPayload) {
    const userVerifyKey =
      (await core.jwt.getUserVerifyKey(payload.userId)) ??
      (await core.jwt.updateNewUserVerifyKey(payload.userId)).jwtVerifyKey;
    const currKey = await core.jwt.getCurrKey();

    if (!currKey) {
      return null;
    }

    const token = jwt.sign(
      payload satisfies JWTPayload,
      signingKey(currKey.value.key, userVerifyKey),
      {
        algorithm: currKey.value.alg,
        keyid: currKey.id.toString(),
        expiresIn: "8Weeks",
      },
    );
    await core.oauth2.markSeen(payload.userId);
    return token;
  }

  public async verify(token: string): Promise<VerifyResult> {
    try {
      const decodedToken = jwt.decode(token, { complete: true });
      const unVerifiedPayload = decodedToken?.payload;
      const keyId = Number(decodedToken?.header.kid);
      let nearExp = false;

      if (isNaN(keyId)) {
        return { payload: null };
      }
      if (typeof unVerifiedPayload !== "string" && typeof unVerifiedPayload?.exp === "number") {
        const exp = unVerifiedPayload.exp;
        const expMs = exp * 1000;
        if (expMs < Date.now() + fourteenDays) {
          nearExp = true;
        }
      }

      if (
        !unVerifiedPayload ||
        typeof unVerifiedPayload === "string" ||
        !("userId" in unVerifiedPayload) ||
        typeof unVerifiedPayload.userId !== "string"
      ) {
        return { payload: null };
      }

      const value = await core.jwt.findJwtKey(keyId);
      const userKey = await core.jwt.getUserVerifyKey(unVerifiedPayload.userId);

      if (!value || !userKey) {
        return { payload: null };
      }

      const verified = jwt.verify(token, signingKey(value.key, userKey), {
        algorithms: [value.alg],
        complete: true,
      });

      const payload = await JWTPayloadSchema.safeParseAsync(verified.payload);

      if (payload.success) {
        const data = {
          userId: payload.data.userId,
        } satisfies JWTPayload;

        if (nearExp) {
          const newToken = await this.sign(data);
          return {
            payload: data,
            newToken: newToken ?? undefined,
          };
        }
        return {
          payload: data,
          newToken: undefined,
        };
      }

      return { payload: null };
    } catch {
      return { payload: null };
    }
  }
}
