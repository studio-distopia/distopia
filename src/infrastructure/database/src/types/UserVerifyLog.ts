export type UserVerifyLog = {
  id: number;
  userId: string;
  guildId: string;
  success: boolean;
  // A JSON value (or null) read back from the DB's Json column -- already validated at the
  // app-core trust boundary before it was ever written (see utils/fingerprint.ts), so there's
  // no narrower type worth declaring here than unknown.
  fingerprint: unknown;
  fingerprintHashes: string[];
  relatedUserIds: string[];
  // The OAuth2 email on file for this user at the time of this attempt (UserDiscord.email),
  // kept only to match other accounts sharing it -- never shown in the guild log.
  email: string | null;
  // Keyed hash of this attempt's IP (the raw IP is never stored) -- see the schema.
  ipHash: string | null;
  sameIpUserIds: string[];
  sameEmailUserIds: string[];
  // infra-aip's checkVpn result for this attempt's IP, flattened -- all false/null when the
  // check wasn't run or failed outright.
  isVpn: boolean;
  isProxy: boolean;
  isTor: boolean;
  vpnProvider: string | null;
  createdAt: Date;
};

export type UserVerifyLogCreateInput = Pick<UserVerifyLog, "userId" | "guildId" | "success"> & {
  // Must already be a well-formed JSON value (validated upstream) -- see
  // UserVerifyLogTable.create for where this is handed to Prisma's Json column.
  fingerprint?: unknown;
  fingerprintHashes?: string[];
  relatedUserIds?: string[];
  email?: string | null;
  ipHash?: string | null;
  sameIpUserIds?: string[];
  sameEmailUserIds?: string[];
  isVpn?: boolean;
  isProxy?: boolean;
  isTor?: boolean;
  vpnProvider?: string | null;
};
