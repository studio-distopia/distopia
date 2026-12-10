---
name: legal-docs
description: Editing distopia's Terms of Service (利用規約), Privacy Policy (プライバシーポリシー), and the cookie-consent / external-transmission setup they describe. Use when changing Terms.md / Privacy.md, adding or removing any third-party script, SDK, cookie, or analytics on the web or docs site, or touching consent.svelte.ts / CookieConsent.svelte.
---

# Terms, Privacy Policy & Cookie Consent

Not legal advice. For material changes (new data collection, paid plans, liability wording),
recommend the user have a professional review it.

## Files

| File | Role |
|---|---|
| `src/presentation/web/src/lib/contents/Terms.md` | 利用規約 (rendered at `/terms`) |
| `src/presentation/web/src/lib/contents/Privacy.md` | プライバシーポリシー (rendered at `/privacy`) |
| `src/presentation/web/src/lib/contents/SpecificCommercialTransactionAct.md` | 特定商取引法に基づく表記 — only relevant once paid plans launch |
| `src/presentation/web/src/lib/client/consent.svelte.ts` | Consent state: our banner choice, or Google CMP (IAB TCF) result |
| `src/presentation/web/src/lib/components/CookieConsent.svelte` | Our banner (non-EEA visitors) |
| `src/presentation/web/src/lib/client/sentry.ts` | Client Sentry init — only called after consent |
| `src/presentation/web/src/routes/+layout.svelte` | Gates GA / AdSense / Sentry on consent |
| `src/presentation/web/src/routes/+layout.server.ts` | `tcfRegion` from Cloudflare's `cf-ipcountry` (EEA + UK + CH) |

The markdown goes through `MarkDown.svelte`, which substitutes `DISCORD_INVITE_LINK` and
`BOT_INVITE_LINK`. Format with Prettier afterwards (it re-aligns tables):
`cd src/presentation/web && sudo bunx prettier --write src/lib/contents`.

## Invariants

- **The operator is an individual.** Never put the operator's real name, `SELLER_NAME`, email,
  address, or phone number into Terms/Privacy, and don't point readers to the 特商法 page for
  contact. Contact is the official Discord (`DISCORD_INVITE_LINK`); name/address are "disclosed
  on request without delay" (allowed for individuals under APPI). No 代表者 wording (that's for
  corporations).
- **Scope** names every domain: `distopia.top`, `distopia.jp`, `docs.distopia.top`,
  `docs.distopia.jp`, plus the Discord bot. Keep Terms and Privacy in sync when one changes.
- **External-transmission table** (Privacy 第5条, required by 電気通信事業法 第27条の12) must list
  every third party the visitor's browser sends data to, with info sent, purpose, and whether
  consent is required. Adding/removing any script, SDK, pixel, iframe, or font CDN on the web
  app **or** the docs site (separate repo, currently Cloudflare Web Analytics only) means
  updating this table. Also update 第7条's list of US vendors if a new processor is added.
- **No paid-plan text until paid plans actually launch** (no Stripe in Privacy, no 有料プラン
  article in Terms). When they launch, add both back together with the 特商法 page review.
- **Terms liability (消費者契約法):** never fully exempt liability for the operator's negligence
  toward consumers; keep the 故意・重過失 carve-out and the "通常の損害に限る" limit for 軽過失.
- **Terms changes (民法548条の4):** keep the article requiring advance on-site notice of the
  change, its content, and its effective date.
- **Member verification (Privacy 第4条 / Terms 第5条)** must match `src/presentation/verify`: the
  guild log (`src/log.ts`) never posts the email or IP, only *why* accounts look related
  (「IPが一緒です」「メールアドレスが一緒です」「端末情報が一緒です」); the IP and email are stored only as
  HMACs under `VERIFY_IP_HASH_KEY`. Matching looks back `VERIFY_MATCH_WINDOW_DAYS` (30) and rows
  are purged after `VERIFY_LOG_RETENTION_DAYS` (180) — both in `app-core/src/VerifyLog.ts` and
  both stated in 第4条/第9条. Changing the log, what `UserVerifyLog` stores, or either number
  means updating the policy too. The `/verify/[guildId]` page carries the pre-click consent
  notice — keep it in sync as well.
- **Privacy 第8条/第9条** state that OAuth2 tokens/email are encrypted (`USER_DISCORD_ENCRYPTION_KEY`,
  `infra-database`'s `UserDiscordTable`), revoked and deleted after `OAUTH2_INACTIVE_DAYS` (90,
  `app-core/src/OAuth2.ts`) without a login or session renewal, and that DB backups are pruned
  after 14 days (`k8s/db/backup-cronjob.yaml`). Change the policy with any of those.
- Bump `制定・最終改定日` at the bottom of each document you change.

## Consent model

| Visitor | Who asks | GA | AdSense | Client Sentry |
|---|---|---|---|---|
| Not EEA/UK/CH | Our banner (`CookieConsent.svelte`) | Consent only | Personalized on consent, `requestNonPersonalizedAds = 1` on refusal | Consent only |
| EEA/UK/CH (`tcfRegion`) | Google CMP inside the AdSense tag | TCF purpose 1 + vendor 755 (Google) | Loaded up front; reads TCF itself | TCF **publisher** purposes 1 and 10 |

- Nothing third-party loads before a choice (except AdSense for TCF visitors, which is what shows
  the CMP). Changing a choice reloads the page and, on withdrawal, clears `_ga*`/`__gads`-style
  cookies and Sentry's replay session.
- Footer "Cookie設定" → `openConsentSettings()`: reopens our banner, or Google's revocation
  message for TCF visitors.
- Sentry isn't an IAB vendor, so for TCF visitors it rides on the site's own (publisher)
  purposes. This depends on AdSense → プライバシーとメッセージ → 欧州の規制 → 設定 →
  「自身で使用する用途」 having purposes 1 and 10 with legal basis 同意. If that setting is
  removed, Sentry silently stays off in the EEA (fails closed).
- Server-side Sentry doesn't need browser consent (nothing leaves the visitor's device), but it
  stays pinned to `SENTRY_DATA_COLLECTION` in `src/lib/sentry.ts` (no cookies, bodies, IPs).

### Adding a new consent-requiring tool

1. Gate it in `+layout.svelte` on `consent.choice === "granted"` (Google products) or
   `consent.sentry`-style flag (own-purpose processors); never load it at module top level or in
   `app.html`.
2. Decide its TCF mapping in `watchTcfConsent()`: an IAB vendor → its GVL vendor id + purposes;
   otherwise publisher purposes (and add them in AdSense if new).
3. Mention it in the banner text and the Privacy table, and add/adjust an E2E case in
   `src/routes/page.e2e.ts`.

## Checklist before finishing

- [ ] No personal info about the operator in Terms/Privacy
- [ ] Privacy table matches what the web and docs sites actually load
- [ ] Terms and Privacy scope lists agree
- [ ] 制定・最終改定日 updated
- [ ] `bun run check` and `bun run lint` pass in `src/presentation/web`
