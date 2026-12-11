---
name: mskit-trade-hygiene
description: Outreach data hygiene for foreign trade email campaigns — recipient filtering rules, MCP send-email dryRun pre-send checks without sending, post-send bounce scanning and status sync (EmailRecord BOUNCED + contact verification) via workbench MCP, and sent-mail verification via cached conversation reads. Never uses local config/ or direct SMTP/IMAP. Use when the user asks to check email validity, pre-check a send, scan/handle bounces, sync verification status, or decide who should (not) receive outreach.
allowed-tools: mcp__mskit-mcp-trade__*
---

# Outreach Hygiene: Verification, Bounce Governance & Recipient Filtering

Owns the **quality and governance** of outreach data across its lifecycle: before sending (who may receive mail, duplicate checks), at send time (avoid duplicates), and after sending (bounce scanning, status sync). It complements `mskit-trade-send` (which performs the actual MCP dryRun → send → follow-up cycle): this skill defines the rules and the bookkeeping; the delivery skill executes the transport.

> Golden rule: **a green "verified" flag from a data source is not proof an address exists** — only a real send/bounce outcome is proof. Every governance action must be recorded back into the workbench via MCP, not just reported; mail transport and settings are MCP-only, never a local `config/` directory.

## Profile Gate (hard gate)

Before doing any work in this skill, verify the user's own company profile **only via the workbench MCP**: call `get-app-data` with `key: "user-profile"`, `raw: true`. There is no local file fallback — never read, create or write `<working directory>/profile/` or `profile/profile.md`. Valid = real company identity and products are present; missing, empty, or an unfilled template skeleton is **not** valid.

- **If MCP is unavailable, the key is absent, or the profile is invalid: refuse to work.** Do not source leads, score customers, draft/send emails, ingest data, sync CRM, or produce any deliverable. Return only a short refusal ("拒绝工作：工作台没有有效的用户画像（AppData user-profile）。请提供企业简介 / 产品目录 / 官网资料，我会通过 MCP 写入画像后继续。"). The only permitted action is to ask for company materials so the main agent can run `mskit-trade-profile`; never auto-generate a profile from nothing.
- Only after a valid profile exists in AppData may this skill proceed. This gate overrides the rest of this skill.

## 1. Recipient Filtering Rules (Who Never Gets Mail)

Before any campaign, filter the candidate list:

| Rule | Handling |
|------|----------|
| System / transactional mailboxes (orders@, cachedsales@, webmaster@, noreply@, postmaster@) | Never send; never ingest as outreach recipients |
| Marketing / info desks with unclear role | Skip unless no better address exists for the company; note the limitation |
| Internal employee fields (creator / follow-up owner) | Never send, never ingest, never write into reports |
| Missing email | Do not guess addresses; flag "missing email, to be supplied" |
| Same domain, multiple similar person names (e.g. Nantha/Nihar/Nihas) | Likely spelling variants of one person — deduplicate before probing/sending |
| Already contacted at same customer + stage + recipient | The workbench rejects duplicates; do not force-send without explicit user approval |

## 2. Pre-Send MCP Check (Without Sending)

Ingest-before-Send comes first: the recipient's customer and contacts must already be in the workbench before any dryRun/send.

For candidate addresses of one campaign:

1. Call `send-email` with `dryRun: true` for each planned recipient. This checks recipient format, placeholder substitution and duplicate (customer + stage + recipient) **without sending anything**.
2. If `wouldSend: false` due to a duplicate, do not force-send without explicit user approval (`allowDuplicate: true`). A dry-run pass is **not** proof the mailbox exists.
3. Treat listed "likely bounce" addresses as high-risk; lower their sending priority, but do not mark them definitively invalid until a real send/bounce outcome says so.
4. Report per-address check results (ready / duplicate / placeholder error / high-risk) and sync any confirmed status changes via `batch-update-contacts` / `mark-email` MCP tools.

## 3. Post-Send Bounce Scanning & Status Sync

1. **Timing**: start checking bounce/reply records about 1 minute after sending via `get-mail-conversations` / `query-emails`; use `refresh: true` only when an up-to-the-minute mail-server pull is needed.
2. For each bounce: identify the original recipient (from the conversation record or EmailRecord correlation), extract the reason, and sync two records back via MCP tools:
   - The corresponding **EmailRecord** → status `BOUNCED`, `note` carries the reason;
   - The corresponding **Contact.verification** → e.g. `Invalid (退信 550 5.1.1)`; later outreach skips it.
3. Classify causes (nonexistent address / invalid domain / full mailbox / policy rejection / spam-flagged / temporary) and give a remedy per class — see the bounce code reference in `mskit-trade-send/references/bounce-codes.md`.

## 4. Sent-Mail Verification (MCP conversation reads)

Sending servers may rewrite the `Message-ID`. To verify what actually left:

1. After sending, read the workbench conversation cache via `get-mail-conversations` and match by **recipient + subject** (not by the client-side Message-ID).
2. Use `query-emails` / `mark-email` to keep EmailRecord status and IDs consistent — this is the reliable key for later threading and bounce correlation.

> Boundary: mail reads go through the workbench MCP cache; never open a direct IMAP/SMTP connection from the plugin and never read a local `config/` file. `refresh: true` forces a server pull when stale data is not acceptable.

## 5. Status & Stage Conventions

- `EmailRecord` is the single source of truth for "did we ever mail this customer": unique per customer + stage + recipient.
- Stage codes follow the campaign cadence: `D0` (first touch), `D+2`, `4.1 / 4.2 / 4.3`, `follow-up` variants; route-specific suffixes (e.g. `D0-route`) are allowed.
- Registering a send with status SENT automatically advances the customer `devStatus` NEW → CONTACTED; replies found later are advanced to REPLIED by the follow-up process — never roll these back manually without the user's say-so.

## Output Contract

Return as your subagent result (verbatim): filtering decisions (counts per rule), per-address probe verdicts with SMTP codes, bounce scan results with causes and remedies, verification-sync counts, and any record updates performed. Every failure is stated honestly; never fabricate probe or bounce results.
