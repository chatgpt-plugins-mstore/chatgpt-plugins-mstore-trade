---
name: mskit-trade-send
description: Send foreign trade outreach emails and handle follow-up through the LQHD workbench MCP tools only (send-email, get-mail-conversations, query-emails, mark-email). SMTP/IMAP settings live in workbench AppData smtp-settings; never read or create a local config/ directory. Use when the user wants to actually send emails, pre-check a send, or check/analyze bounces and replies.
allowed-tools: mcp__mskit-mcp-trade__*
---

# Email Sending and Follow-up (MCP-only)

Responsible for actually sending foreign trade outreach emails, pre-send checks, post-send reply/bounce follow-up, and bounce cause analysis. It works together with `mskit-trade-mail-agent` (which only writes outreach emails): first write the email with mail-agent, then send it with this skill.

> Golden rule: **all mail operations go through the LQHD workbench MCP (`mskit-mcp-trade`)**. SMTP credentials are stored in the workbench AppData key `smtp-settings`, configured in the workbench settings page. The plugin must never read, write or auto-create `config/`, `config/mail.json`, or any local mail file — this applies to new projects too. Hardcoding mailboxes, authorization codes, or server addresses is prohibited.

## Profile Gate (hard gate)

Before doing any work in this skill, verify the user's own company profile **only via the workbench MCP**: call `get-app-data` with `key: "user-profile"`, `raw: true`. There is no local file fallback — never read, create or write `<working directory>/profile/` or `profile/profile.md`. Valid = real company identity and products are present; missing, empty, or an unfilled template skeleton is **not** valid.

- **If MCP is unavailable, the key is absent, or the profile is invalid: refuse to work.** Do not source leads, score customers, draft/send emails, ingest data, sync CRM, or produce any deliverable. Return only a short refusal ("拒绝工作：工作台没有有效的用户画像（AppData user-profile）。请提供企业简介 / 产品目录 / 官网资料，我会通过 MCP 写入画像后继续。"). The only permitted action is to ask for company materials so the main agent can run `mskit-trade-profile`; never auto-generate a profile from nothing.
- Only after a valid profile exists in AppData may this skill proceed. This gate overrides the rest of this skill.

## Ingest-before-Send (hard gate)

Before sending ANY email, the recipient's company AND the named contact(s) MUST already exist in the workbench backend database. Never send to an address that exists only in a local file.

1. Verify the customer exists via MCP first: `query-customers` (by company name) or `list-customers` (`country: <CC>`, `limit: 200`, paginate `offset`). If absent, ingest the customer FIRST with `batch-upsert-customers` following the normal ingestion rules (full company data — never a bare email address; score/tier per the standing rules), then ingest the named contact(s) with `batch-update-contacts` (name / title / email / verification status).
2. Re-verify via MCP that the customer and contacts are persisted, then send with `customer: "<indexCode>"` so the EmailRecord links to the workbench customer. Sending with a bare `to` for a recipient that has no workbench customer is prohibited.
3. If ingestion fails (MCP error / validation 400), stop — do not send; report the failure honestly.
4. This gate applies to single sends and batch sends alike. The workbench existence gate for company reports does not replace it.

## MCP Tool Contract

| Purpose | MCP tool | Notes |
|---------|----------|-------|
| Pre-send check | `send-email` with `dryRun: true` | Validates recipient, placeholders, duplicate stage/recipient; returns `wouldSend` / `alreadySent`. Does not actually send. |
| Send | `send-email` | Uses workbench SMTP settings automatically; writes EmailRecord and advances NEW → CONTACTED. |
| Read conversations / replies | `get-mail-conversations` | Served from workbench MySQL cache; use `refresh: true` only when an up-to-the-minute pull is needed. |
| Query email records | `query-emails` | Read-only query over EmailRecord, useful for stage/recipient verification. |
| Register status changes | `mark-email` | Registers SENT/BOUNCED and related status changes; never write a local send log. |

Discover the exact tool names/schemas from the MCP server exposed in the current session; do not invent parameters. SMTP settings are read by the workbench itself from AppData `smtp-settings` — the plugin never fetches them for display and never prints authorization codes.

## When to Use

- The user requests to "send" an outreach email (not just write it)
- The user requests a pre-send check / duplicate check
- The user requests to check for bounces, analyze bounce causes, or provide solutions

## Workflow

### 1. Pre-send Check (Mandatory)

This check runs AFTER the Ingest-before-Send gate has passed (customer + contacts already in the workbench).

**English-only check (mandatory)**: before the dry-run, confirm the subject and body are written in English. If any email text is in Chinese or a local language (e.g. Portuguese), stop and rewrite it in English — do not send it.

**Mail rules gate**: before any drafting or pre-send check, call MCP `get-mail-rules` and follow the returned rules. When it returns `configured=false`, stop and tell the user to configure rules in workbench 设置 → 发信规则 (the workbench `send-email` tool hard-blocks real sends without rules).
**Signature gate & chat display**: before any drafting or pre-send check, call MCP `get-app-data` (`key: \"email-signature\"`, `raw: true`). Enabled with non-empty `html` → body without a signature block, and the green status line `<span style=\"color:green\">✅ 后台签名：已启用（工作台发信时自动追加签名，正文不含签名块）</span>`; not enabled / absent / empty → STOP, show the red status line `<span style=\"color:red\">❌ 后台签名：未启用 — 请先在后台设置中启用签名后再写信/发信</span>`, ask the user to enable the backend signature, and never draft or send an unsigned email. Always show the full drafted letter in the chat (subject, recipient, complete body) followed by exactly one status line.

Before every real send, call `send-email` with `dryRun: true` and the same payload you intend to send. Supply `customer` (index code / id) when the recipient is a known workbench customer, `to` otherwise, plus `subject`, `body`, `stage`.

- If `wouldSend: false` because of a duplicate, stop and ask the user whether to force it (`allowDuplicate: true`); never silently resend.
- If placeholders remain (for example `%公司%` / `%联系人%` / `%国家%` not substituted), the MCP rejects the call with 400 — substitute from the selected customer/template first.
- Dry-run does not test SMTP delivery; if the workbench reports SMTP misconfiguration, ask the user to fix it in the workbench settings page (AppData `smtp-settings`), not in a local config file.

### 2. Sending

Send **only after explicit user confirmation** of recipient, subject and body:

```
send-email({
  customer: "<indexCode or id if known>",
  to: "<recipient email>",
  subject: "...",
  body: "...",
  html: false,              // true only when body is an HTML fragment
  stage: "D0",              // D0 / D+2 / 4.1 / follow-up ...
  attachments: [],          // optional, base64, <=10 files
  note: "..."               // optional
})
```

- Omit `to` when `customer` is supplied and the customer has a public email or primary contact email; otherwise pass `to` explicitly.
- `cc` / `replyTo` follow the tool schema; leave them unset to use workbench defaults.
- A single send is one MCP call. For batches, make one call per recipient; there is no local batch file and no local send log.
- The tool returns `sent`, `recorded`, `to`, `subject`, `stage`, `messageId`, `sentAt`, `emailRecordId`, `devStatusAdvanced`. Relay the result faithfully; do not claim success on error.

### 3. Post-send Follow-up and Bounce Check

- Use `get-mail-conversations` (optionally `refresh: true`) to read the conversation for the customer and detect bounces/replies.
- Use `query-emails` to verify the EmailRecord for the stage/recipient and to spot BOUNCED states.
- Use `mark-email` / the MCP's status tools to register BOUNCED and sync contact verification when a bounce is confirmed.
- Tencent Enterprise Mail may rewrite Message-ID; correlate by recipient + subject + time, not by Message-ID alone.

### 4. Bounce Cause Analysis and Solutions

For each bounce, give a category (nonexistent address / invalid domain / mailbox full / policy rejection / spam-flagged / temporary failure), a remedy, and whether it matched a sent record. See `references/bounce-codes.md` for common categories. Organize the report as "bounce list + cause classification + solutions" and recommend retry / switch contact / switch channel / optimize content.

## Output Conventions

- Report the MCP result fields as-is: `sent`, `skipped`, `reason`, `recorded`, `devStatusAdvanced`, `messageId`, `sentAt`.
- Never fabricate a send, a bounce check, or a status update when MCP is unavailable — state the failure and present what is known.

## Notes

- **No `config/` directory, no local mail files, no local send logs**: only workbench MCP + AppData.
- Do not retry a failed send more than necessary, to avoid being flagged as spam.
- Protect mailbox credentials; never print authorization codes, even if the tool exposes masked settings.
- Comply with anti-spam regulations and data compliance requirements in the target region.
