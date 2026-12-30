import { randomUUID } from "crypto";

import type { UserDiscordUpsertInput } from "infra-database/types";
import type { Guilds } from "repo-redis";

import type { AppState } from "./AppState";
import { Base } from "./Base";
import type { Guild } from "./Guild";

const DAY_MS = 24 * 60 * 60 * 1000;
// Longer than a session JWT's 8-week lifetime, so a user past this can't still be logged in.
// The privacy policy (Privacy.md 第9条) states this period -- change both together.
export const OAUTH2_INACTIVE_DAYS = 90;

export class OAuth2 extends Base {
  constructor(
    state: AppState,
    private readonly guild: Guild,
  ) {
    super(state);
  }

  public async savePKCE(redirectTo?: string) {
    const sessionId = randomUUID();
    const sessionKey = randomUUID();
    await this.state.memory.oauth2PKCE.set(sessionId, {
      sessionKey,
      createdAt: new Date(),
      redirectTo,
    });
    return { sessionId, sessionKey };
  }

  public async getPKCE(sessionId: string) {
    return await this.state.memory.oauth2PKCE.get(sessionId);
  }

  public async deletePKCE(sessionId: string) {
    return await this.state.memory.oauth2PKCE.delete(sessionId);
  }

  public async updateTokens() {
    const upsertQuery: UserDiscordUpsertInput[] = [];
    const deleteQuery: string[] = [];

    for (const {
      userId,
      refreshToken,
      email,
      updatedAt,
      lastSeenAt,
    } of await this.state.database.userDiscord.findAll()) {
      if (Date.now() > lastSeenAt.getTime() + OAUTH2_INACTIVE_DAYS * DAY_MS) {
        // Transient failures throw: keep the tokens and retry the revoke on the next run.
        const revoked = await this.state.discord.oauth2.revokeToken(refreshToken).then(
          () => true,
          () => false,
        );
        if (revoked) {
          deleteQuery.push(userId);
        }
        continue;
      }
      if (Date.now() > updatedAt.getTime() + 6 * DAY_MS) {
        // Transient failures throw: keep the tokens and retry on the next run.
        const updatedData = await this.state.discord.oauth2
          .resetAccessToken(refreshToken)
          .catch(() => undefined);
        if (updatedData === undefined) {
          continue;
        }
        if (updatedData) {
          upsertQuery.push({
            userId,
            refreshToken: updatedData.refreshToken,
            accessToken: updatedData.accessToken,
            email,
          });
        } else {
          deleteQuery.push(userId);
        }
      }
    }

    await this.state.database.userDiscord.upsertAll(upsertQuery);
    await this.state.database.userDiscord.deleteAll(deleteQuery);
  }

  // Called on every session sign (login and renewal), so an active user never hits the
  // inactivity revoke in updateTokens.
  public async markSeen(userId: string) {
    await this.state.database.userDiscord.markSeen(userId);
  }

  public async codeToUser(code: string) {
    const tokens = await this.state.discord.oauth2.parseCode(code);

    if (!tokens) {
      return null;
    }

    const { accessToken, refreshToken } = tokens;

    const user = await this.state.discord.oauth2.fetchUserInfo(accessToken);

    if (!user) {
      return null;
    }

    await this.state.database.userDiscord.upsert({
      userId: user.id,
      accessToken,
      refreshToken,
      email: user.email,
      lastSeenAt: new Date(),
    });

    const { id, email, username, avatarUrl, bannerUrl } = user;

    await this.state.memory.userOAuth2.set(id, {
      email: email ?? undefined,
      username,
      avatarUrl: avatarUrl ?? undefined,
      bannerUrl: bannerUrl ?? undefined,
      updatedAt: new Date(),
    });

    return user;
  }

  public async getGuildsHasOwnerOrAdmin(userId: string, useCache: boolean = true): Promise<Guilds> {
    const allGuilds = (await this.getGuilds(userId, useCache)) ?? [];

    const results = await Promise.all(
      allGuilds.map(async (guild) => ({
        guild,
        isAdminOrOwner:
          guild.owner || (await this.state.discord.guild.fetchAdminIds(guild.id)).includes(userId),
      })),
    );

    return results.filter(({ isAdminOrOwner }) => isAdminOrOwner).map(({ guild }) => guild);
  }

  public async getGuilds(userId: string, useCache: boolean = true): Promise<Guilds | null> {
    if (useCache) {
      const cache = await this.state.memory.oauth2Guilds.get(userId);
      if (cache) {
        return cache;
      }
    }

    const token = await this.state.database.userDiscord.find(userId);
    if (!token) {
      return null;
    }

    const { accessToken } = token;
    const data = await this.state.discord.oauth2.fetchGuilds(accessToken);

    if (data) {
      const rows = await this.state.database.guild.findMany(data.map(({ id }) => id));
      const guilds = await Promise.all(
        data.map(
          async (
            { id, name, icon, banner, owner, approximate_member_count, approximate_presence_count },
            index,
          ) => {
            const isBotJoined = await this.guild.isBotJoined(id);
            const isPublic = Boolean(rows[index]?.public);
            return {
              id,
              name,
              icon,
              banner,
              owner,
              approximate_member_count: approximate_member_count ?? undefined,
              approximate_presence_count: approximate_presence_count ?? undefined,
              isBotJoined,
              isPublic,
            };
          },
        ),
      );
      await this.state.memory.oauth2Guilds.set(userId, guilds);
      return guilds;
    }

    return null;
  }

  public async joinGuild(userId: string, guildId: string) {
    const token = await this.state.database.userDiscord.find(userId);

    if (!token) {
      return null;
    }

    const { accessToken } = token;

    return await this.state.discord.oauth2.joinGuild(userId, guildId, accessToken);
  }
}
