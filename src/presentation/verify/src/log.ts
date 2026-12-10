import type { VerifyRequestContext } from "distopia";
import type { GuildVerify, UserVerifyLog } from "infra-database/types";

import type { BotClient } from "./bot";

// Discord embed field values cap at 1024 chars -- exceeding it rejects the whole embed, losing
// the log entry exactly for the highest-signal case (lots of related accounts). One line runs
// ~45 chars for the mention + ~45 for the reasons, so 10 lines stays well under the cap.
const MAX_RELATED_SHOWN = 10;

// Posts one log entry per verify attempt to the admin-configured log channel -- a no-op when
// unset. The email and IP are never posted (the privacy policy promises this): related accounts
// are listed with *what* they share ("IPが一緒です"), not the shared value itself.
export async function postVerifyLog(
  bot: BotClient,
  setting: GuildVerify,
  row: UserVerifyLog,
  reason: string | null,
  { headers }: VerifyRequestContext,
): Promise<void> {
  if (!setting.logChannelId) {
    return;
  }

  const fields: { name: string; value: string }[] = [
    { name: "ユーザー", value: `<@${row.userId}> (${row.userId})` },
    { name: "結果", value: row.success ? "✅ 成功" : "❌ 失敗" },
  ];

  if (reason) {
    fields.push({ name: "拒否理由", value: reason });
  }

  const country = headers["cf-ipcountry"];
  if (country) {
    fields.push({ name: "国", value: country });
  }

  if (row.isVpn || row.isProxy || row.isTor) {
    const flags = [row.isVpn && "VPN", row.isProxy && "Proxy", row.isTor && "Tor"]
      .filter(Boolean)
      .join(", ");
    fields.push({
      name: "VPN/Proxy検知",
      value: row.vpnProvider ? `${flags} (${row.vpnProvider})` : flags,
    });
  }

  const related = relatedAccounts(row);
  if (related.length > 0) {
    const shown = related
      .slice(0, MAX_RELATED_SHOWN)
      .map(({ userId, reasons }) => `<@${userId}> (${userId}): ${reasons.join("、")}`);
    if (related.length > MAX_RELATED_SHOWN) {
      shown.push(`…他 ${related.length - MAX_RELATED_SHOWN} 件`);
    }
    fields.push({ name: "サブ垢の可能性", value: shown.join("\n") });
  }

  try {
    await bot.sendMessage(setting.logChannelId, [
      {
        color: row.success ? 0x57f287 : 0xed4245,
        fields,
        timestamp: row.createdAt.toISOString(),
      },
    ]);
  } catch (error) {
    // Best-effort notification -- a missing channel/permission must never fail the
    // verification response the user is actually waiting on.
    console.error(`[verify] failed to post log to ${setting.logChannelId}`, error);
  }
}

// One entry per related account, listing every signal it shares, in this fixed order.
export function relatedAccounts(row: UserVerifyLog): { userId: string; reasons: string[] }[] {
  const signals: [string[], string][] = [
    [row.sameIpUserIds, "IPが一緒です"],
    [row.sameEmailUserIds, "メールアドレスが一緒です"],
    [row.relatedUserIds, "端末情報が一緒です"],
  ];
  const byUser = new Map<string, string[]>();
  for (const [userIds, reason] of signals) {
    for (const userId of userIds) {
      byUser.set(userId, [...(byUser.get(userId) ?? []), reason]);
    }
  }
  return [...byUser].map(([userId, reasons]) => ({ userId, reasons }));
}
