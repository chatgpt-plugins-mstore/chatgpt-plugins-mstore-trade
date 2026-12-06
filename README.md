# LQHD Finder — Codex Plugin for Foreign Trade Customer Development

A **Codex plugin** in the **portable Agent Plugins format** (`$schema: https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`). It turns Codex into a foreign trade customer development workspace: eight specialist subagents (custom TOML agents), eight auto-discovered skills, project-level orchestration instructions (`AGENTS.md`) and one MCP connector declaration. Together they cover the full loop — our company profile → overseas lead sourcing → background checks with a workbench existence gate → personalized four-part development letters → workbench ingestion with data-quality audits → follow-up waves with bounce governance → client / regional intelligence reports.

It also handles the two kinds of xlsx exported by Teyi Consulting — **company lists** (many companies + public corporate emails: background checks, fit notification, public-email outreach, workbench ingestion) and **contact lists** (one company + many contacts: pull company data from the workbench, insert contacts, write role-tailored letters). The two executors are chained into a pipeline through `lqhd-mcp-server`.

## Basic Information

| Item | Value |
|----|----|
| Identifier (`name`) | `lqhd-codex` |
| Type | Codex plugin — portable Agent Plugins format (skills + custom TOML subagents + MCP + project instructions) |
| Manifest | `plugin.json` (root); compatibility manifest at `.codex-plugin/plugin.json` |
| MCP declaration | `.mcp.json` (root, stdio bridge → `http://127.0.0.1/mcp`) |
| Host | OpenAI Codex (plugins / custom agents / project instructions) |
| Lead subagent | `lqhd-finder-team-lead` |
| Version | 1.3.2 |
| Author | Martin Liu <mutian_xiangcai@outlook.com> |
| License | MIT |
## Signature Rule (hard rule)

Before drafting any email (including follow-ups, templates and outreach letters), call MCP `get-app-data` with `key: \"email-signature\"`, `raw: true`. If `enabled: true` and `html` is non-empty, the workbench appends the signature at send time — write the body WITHOUT any signature block (no \"Best regards\" line, no name/company/contact footer, no `<!--lqhd-signature-->` marker). If it is not enabled (or the key is absent / `html` empty), STOP: do not draft or send a letter, do not write a manual signature; show the red status line and ask the user to enable the signature in the workbench settings first. An unsigned email is no longer allowed.

Every drafted email MUST be displayed in the chat in full (subject, recipient, complete body) — never a summary or a claim that it was written — followed immediately by exactly one status line: green text with a green checkmark `<span style=\"color:green\">✅ 后台签名：已启用（工作台发信时自动追加签名，正文不含签名块）</span>` when enabled; red text `<span style=\"color:red\">❌ 后台签名：未启用 — 请先在后台设置中启用签名后再写信/发信</span>` when not enabled. Never invent or manually write a signature, and never merely state in chat that the signature was handled. Never read or write a local signature file.
## Directory Structure

```
lqhd-codex/
├── plugin.json                  # portable manifest (identity + OpenAI display info)
├── .mcp.json                    # MCP declaration (lqhd-mcp-server, stdio bridge → http://127.0.0.1/mcp)
├── mcp/http-bridge.mjs          # stdio ⇄ streamable-HTTP bridge (bypasses the Codex sandbox HTTP proxy)
├── .codex-plugin/plugin.json    # optional compatibility manifest (displayName/descriptionZh/settings)
├── AGENTS.md                    # Codex project-level orchestration instructions
├── agents/                      # 8 custom subagents as TOML (name / description / developer_instructions)
│   ├── lqhd-finder-team-lead.toml
│   ├── lqhd-mail-agent.toml
│   ├── lqhd-flush-agent.toml
│   ├── lqhd-report-agent.toml
│   ├── lqhd-teyi-company-list-agent.toml
│   ├── lqhd-teyi-contact-list-agent.toml
│   ├── lqhd-workbench-agent.toml
│   └── lqhd-followup-agent.toml
├── skills/                      # 9 skills, auto-discovered from this root directory
│   ├── lqhd-customer-report/
│   │   ├── SKILL.md
│   │   └── references/company-background-report-template.md
│   ├── lqhd-customer-search/
│   │   ├── SKILL.md
│   │   └── references/country-lead-report-template.md   # 17-column CSV-ready table
│   ├── lqhd-user-profile/SKILL.md
│   ├── lqhd-mail-delivery/
│   │   ├── SKILL.md
│   │   └── references/bounce-codes.md
│   ├── lqhd-mail-template/SKILL.md
│   ├── lqhd-workbench-sync/SKILL.md
│   ├── lqhd-outreach-hygiene/SKILL.md
│   └── lqhd-teyi-crm-sync/SKILL.md
├── LICENSE
└── README.md
```

Codex discovers skills automatically from the root `skills/` directory — skills are **not** listed in the manifest. There is no `commands/` directory: Codex has no slash-command mechanism; trigger a skill with `$<skill-name>` and use `/subagents` to inspect agent threads.

## Installation (Codex)

1. **Register the local marketplace** — put this directory where Codex can reach it, then run:
   ```
   codex plugin marketplace add /absolute/path/to/lqhd-codex
   ```
   This plugin is also listed in the [`chatgpt-plugins-mstore-marketplace`](https://github.com/chatgpt-plugins-mstore/chatgpt-plugins-mstore-marketplace) catalog, which points at this repository over Git (`ref: main`), so it can be installed from that marketplace as well.

2. **Enable the custom subagents** — copy the TOML role files into your project so Codex loads them as subagents:
   ```
   cp -r <plugin>/agents/. <project>/.codex/agents/
   ```
   Each file declares `name`, `description` and `developer_instructions` (the full specialist prompt). Use the `name` field as the subagent identifier; do not use display names. Run `/subagents` to inspect the threads.

3. **Install the project instructions** — copy `AGENTS.md` to your project root (or to `~/.codex/AGENTS.md` to apply it globally). It is the orchestrator persona, the full workflow SOP and the guardrails; the specialist subagents and skills remain usable even if your client ignores this file.

4. **MCP endpoint** — `.mcp.json` declares `lqhd-mcp-server` as a **stdio** server: `node mcp/http-bridge.mjs`, which speaks MCP on stdin/stdout and forwards each request to `http://127.0.0.1/mcp` over plain Node `http`. The bridge exists because Codex Desktop on Windows routes HTTP MCP traffic through its sandbox network proxy, and that proxy forwards in **absolute-form** (`POST http://localhost/mcp HTTP/1.1`). The workbench's Nitro router treats the whole absolute URL as a route path and answers `404 Cannot find any route matching http://localhost/mcp.`, so the handshake fails and the server is auto-disabled. Two other pitfalls worth knowing when diagnosing MCP on Windows: (a) Docker Desktop's WSL relay (`wslrelay.exe`) can squat on `127.0.0.1:80` and accept connections without ever answering — Rust clients then hang ~30 s; (b) `localhost` may resolve to `[::1]` first. Verify the origin with `curl -X POST http://127.0.0.1/mcp -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}'`.

5. **Prerequisites** — a valid **user company profile** is mandatory and must exist in workbench AppData `user-profile` (MCP-only; no local `profile/` fallback); without it the plugin refuses to work. Also required: the reachable workbench MCP endpoint (ingestion, profile/template reads, email sending, follow-up), SMTP settings configured in the workbench settings page, and Python (`openpyxl` / `pandas`) for reading Teyi xlsx. No credentials ship with this plugin.

> To use only the roles without installing the whole plugin, copy `agents/*.toml` into `<project>/.codex/agents/`. To use only the instructions, copy `AGENTS.md` to the project root.

## How It Works in Codex

- `AGENTS.md` is the Codex project-level instruction file. It defines the orchestrator persona, the SOP and the guardrails; Codex injects it into the project context.
- The **main agent orchestrates** the eight specialist subagents (custom agents in `.codex/agents/`). For each SOP phase it dispatches a specialist by its `name`, relays the previous phase's output verbatim to the next phase, and compiles the final answer. Subagents never call one another and there is no message-passing channel between them. Use `/subagents` to inspect threads.
- Skills load by their `SKILL.md` descriptions; invoke one with `$<skill-name>` (for example `$lqhd-customer-report`) or let the orchestrator trigger it during a workflow.
- The Teyi CRM sync workflow is triggered with `$lqhd-teyi-crm-sync` (it loads `skills/lqhd-teyi-crm-sync/SKILL.md` in full). There is no `/lqhd-company-flush` slash command — Codex has no slash commands.
- Browser automation uses the connected browser / browser agent (a browser tool or connector). Codex has no built-in "Browser Agent" product feature, so the connected Edge session is driven through the available browser tooling; never enter passwords — ask the user to log in manually.

## Five Hard Gates / Changes Carried Over

1. **Profile Gate** — before any request, the orchestrating agent verifies the user's own company profile **only** through MCP `get-app-data` (`key: "user-profile"`, `raw: true`). There is no local `profile/` fallback; never read, create or write `profile/profile.md`. Missing, empty or template-skeleton profiles mean **refuse all work**. The only permitted action in that state is `$lqhd-user-profile`, and only when the user supplies materials and explicitly asks for the profile. Enforced in `AGENTS.md`, every `SKILL.md` and every agent TOML.
2. **Workbench existence gate** — before generating any company report, query the workbench via MCP: `list-customers` (`country: <CC>`, `limit: 200`, paginate `offset`) or `query-customers` (company name). Match by normalized company key (uppercase, Unicode letters/digits only), cross-check domain and public email. Remove every company already in the DB, report the excluded names with `indexCode`, and never report / mail / re-ingest them. If the query fails, stop the report step — never assume "not in the database". The local `<CC>/companies.json` registry is a separate second gate. Present in `AGENTS.md`, `lqhd-customer-search`, `lqhd-report-agent`, `lqhd-teyi-company-list-agent` and `lqhd-teyi-crm-sync`.
3. **Report templates (`references/`)** — individual background reports load `skills/lqhd-customer-report/references/company-background-report-template.md`; country/地区 reports load `skills/lqhd-customer-search/references/country-lead-report-template.md` and keep its **17-column CSV-ready table** intact as the workbench ingestion contract. Never reconstruct report structure from memory. The `lqhd-report-agent` TOML carries both this references path and the workbench gate.
4. **MCP-only mail and profile** — sending uses `send-email` with a mandatory `dryRun: true` pre-send check (recipient / placeholders / duplicates), then `send-email` after explicit confirmation; replies and bounces use `get-mail-conversations` / `query-emails` / `mark-email`. Templates use `email-templates` and profile uses `user-profile` via `get-app-data` / `upsert-app-data`; SMTP settings live in AppData `smtp-settings`. No `config/`, no local `mail.json`, no in-skill scripts, no direct SMTP/IMAP.
5. **Country-first directories** — the project root contains top-level country-code directories `<CC>/` ONLY: each holds `<company>公司报告.md`, `companies.json` and a `search-list/` subfolder with `LQHD_<CC>_Lead_Report_<YYYY-MM-DD>.md`, plus `emails/` for drafts. Never create `countries/`, `reports/` or `customers/` top-level directories.

## Team Composition (Subagents)

| Role | Subagent `name` | Responsibilities |
|------|----------|------|
| Customer Development Director (Lead) | `lqhd-finder-team-lead` | Task orchestration, information relay, result compilation; runs Phase 0 and Step 5 |
| Outreach Writer | `lqhd-mail-agent` | Personalized development letters and follow-up sequences - English only |
| Regional Client Explorer | `lqhd-flush-agent` | Search / refresh overseas buyer leads by industry, region and size |
| Client Background Reporter | `lqhd-report-agent` | Background checks, buyer profiles, priority scoring, client / regional reports; loads the references template and applies the existence gate |
| Teyi Company List Executive | `lqhd-teyi-company-list-agent` | Teyi xlsx **company lists**: workbench existence check, background-check each company, notify whether they qualify, send letters to public emails, insert company data into `lqhd-mcp-server` |
| Teyi Contact List Executive | `lqhd-teyi-contact-list-agent` | Teyi xlsx **contact lists**: pull company records / public emails from `lqhd-mcp-server`, insert contacts, write role-tailored letters, send when requested |
| Workbench Data Officer | `lqhd-workbench-agent` | Idempotent ingestion, state/coordinate enrichment, new-country setup, report registration, read-only audits |
| Follow-up Cadence Manager | `lqhd-followup-agent` | Email history, due-list decisions (D0 → D+2 → 4.x), stage-appropriate follow-ups, bounce governance, devStatus advancement |

## Built-in Skills

| Skill | Purpose |
|-------|---------|
| `lqhd-customer-search` | Overseas buyer lead search; provides `references/country-lead-report-template.md` (17-column CSV-ready table) for country reports |
| `lqhd-customer-report` | Individual background investigation; provides `references/company-background-report-template.md` for `公司报告` |
| `lqhd-user-profile` | **Our own company profile** — user-supplied materials only; written/read solely through MCP AppData `user-profile`, never a local `profile/` directory |
| `lqhd-mail-delivery` | **Email sending and follow-up (MCP-only)** — `send-email` (dryRun → send), `get-mail-conversations` / `query-emails` / `mark-email`; SMTP in AppData `smtp-settings`, never a local `config/` |
| `lqhd-mail-template` | Reusable templates stored in workbench AppData `email-templates`; variables `%公司%` / `%联系人%` / `%国家%` only (`{{ }}` forbidden) |
| `lqhd-workbench-sync` | Idempotent ingestion (dedup by normalized company key, score < 45 → excluded + competitor), state/coordinate enrichment, new-country setup, report registration, read-only audits, cached conversation reads (`refresh: true` forces a mail-server pull) |
| `lqhd-outreach-hygiene` | Recipient filtering, MCP `send-email` dryRun checks, post-send bounce/reply scans, status sync (EmailRecord BOUNCED + contact verification); no direct IMAP/SMTP or `config/` |
| `lqhd-teyi-crm-sync` | Teyi CRM sync via the connected browser / browser agent: export 已建档 customers → specialist processing → write back 已背调 / 淘汰+无意向 (confirmation-gated, per-company evidence, honest count reconciliation) |

## Core Workflow (Workflow A: Develop Customers by Country)

Prerequisite: a valid our-company profile in workbench AppData `user-profile` (MCP-only). Otherwise the Profile Gate refuses to work.

```
Phase 0  (only when materials are supplied and profile creation is requested) → MCP `upsert-app-data` key `user-profile`
Step 1   Input the target country (plus industry / size conditions)
Step 2   lqhd-flush-agent → structured buyer lead list
Step 2b  Workbench existence gate → `list-customers` / `query-customers`: drop companies already in the DB
Step 3   lqhd-report-agent → match score (0–100) + credibility (p1/p2/p3) → load the country references template
Step 4   lqhd-mail-agent → strictly four-paragraph letters: Opening → What we know about them → Our matching products → Closing
Step 5   Orchestrator → inject leads / scores / letters / profile summary into lqhd-mcp-server
```

Match score and credibility are independent dimensions; prioritize "high match + p1/p2". Reports: individual `公司报告` to `<CC>/<company>公司报告.md`; country search reports to `<CC>/search-list/LQHD_<CC>_Lead_Report_<YYYY-MM-DD>.md` (a new dated file per run, never overwritten). `<CC>` is the ISO two-letter uppercase country code (`MULTI` when undetermined).

## Working-Directory Layout (Country-First)

```
<project root>/
  US/
    Altius Manufacturing公司报告.md    # individual company background report
    North Star Fasteners公司报告.md
    companies.json                     # this country's report registry
    search-list/
      LQHD_US_Lead_Report_2026-11-30.md
      LQHD_US_Lead_Report_2026-12-02.md
    emails/                            # drafted letters for this country
  DE/
    ...
```

User profile, mail templates and SMTP settings are **not files** — they live in workbench AppData via MCP. Never create `countries/`, `reports/`, `customers/`, `profile/` or `config/` directories.

## Teyi xlsx Processing (Identify the Type First)

Read the sheet with Python (`openpyxl` / `pandas`), then route:

| Sheet Type | Determination Basis | Executor |
|---------|---------|--------|
| **Company List** | Multiple rows = multiple different companies; "Contact" mostly N/A; emails are corporate public mailboxes | `lqhd-teyi-company-list-agent` |
| **Contact List** | All rows belong to the same company; rows are different contacts (name + job title) | `lqhd-teyi-contact-list-agent` |

**Type A · Company List** — read columns A–R → workbench existence check and REMOVE companies already in the DB (report name + `indexCode`, stop on query failure) → generate a report for every remaining company via `$lqhd-customer-report`, archive under `<CC>/`, register in `<CC>/companies.json` (ask before regenerating) → notify fit (qualified / partial / not qualified + score + risks) → show four-paragraph public-mailbox letters, send only after explicit confirmation via `$lqhd-mail-delivery` (dryRun → send, then bounce analysis) → insert company data into `lqhd-mcp-server`.

**Type B · Contact List** — read columns S–AJ → pull company record, public emails and stored contacts from MCP → backend-missing fallback (report first; ingest automatically on High credibility, otherwise list doubts and ask the user; on MCP pull failure use only sheet fields, never fabricate background data) → dedup by normalized email (or name + role), insert only new contacts → role-tailored letters (one per named contact, one shared for generic mailboxes) saved under `<CC>/emails/<company-id>/` → show letters, then send only after explicit confirmation (dryRun → send), avoid duplicate sends to public mailboxes, analyze bounces.

Pipeline dependency: Type A must insert the company before Type B can pull it. MCP tool names come from the runtime schema — never hardcoded; failures are reported truthfully. Internal employee emails (creator / follow-up owner) are never mailed, ingested or written into reports.

## MCP Service & Dependencies

`lqhd-mcp-server` is declared in the root `.mcp.json` as a stdio server (`node mcp/http-bridge.mjs`) that bridges to the workbench HTTP endpoint. It is the single entry point for:

1. **Workflow A Step 5** — inject leads / scores / letters / profile summary
2. **Teyi Company List** — insert background-checked company data
3. **Teyi Contact List** — pull company records + public emails, insert contacts
4. **Workbench Data Officer** — idempotent batch ingestion, state/coordinate enrichment, new-country setup (workbench-side boundaries / region names / ports via app-data), report registration, read-only audits
5. **Follow-up Cadence Manager** — pull email history, register sends and bounce statuses, advance devStatus
6. **Profile, templates and mail** — `get-app-data` / `upsert-app-data` for `user-profile`, `email-templates`, `smtp-settings`; `send-email` (with `dryRun: true`), `get-mail-conversations`, `query-emails`, `mark-email`

- The upstream URL defaults to `http://127.0.0.1/mcp`; override with the `LQHD_MCP_URL` environment variable (or pass it as the first argument to `mcp/http-bridge.mjs`).
- Tool names are discovered from the schema actually exposed at runtime, never hardcoded.
- When MCP is not connected / tools are missing / no records are found, state so truthfully and display complete results; never fabricate a successful injection, pull or send.
- No API keys, OAuth secrets, mailbox passwords or authorization codes are bundled. All sends are gated on explicit user confirmation.

## Email Sending and Bounce Handling (MCP-only)

1. **Pre-send check** — call `send-email` with `dryRun: true` to validate recipient, placeholders and duplicates (`wouldSend` / `alreadySent`). Nothing is actually sent.
2. **Send** — after explicit user confirmation, call `send-email` with `customer` / `to` / `subject` / `body` / `stage`; SMTP settings are read by the workbench from AppData `smtp-settings`. EmailRecord is written and NEW → CONTACTED advances automatically.
3. **Reply / bounce check** — `get-mail-conversations` / `query-emails` and `mark-email`; correlate by recipient + subject because servers may rewrite Message-ID.
4. **Bounce analysis** — classify each bounce using `skills/lqhd-mail-delivery/references/bounce-codes.md` and recommend retry / switch contact / switch channel / optimize content.

> No `config/` directory, no local mail file, no local send log, no direct SMTP/IMAP from the plugin.

## Usage

After installation, describe your need in natural language (or trigger `$lqhd-finder-team-lead` manually). Examples:

- Based on the company introduction and product catalog I provide, generate our company profile.
- Help me develop customers in Germany: find customers, score them, write development letters, and inject them into the workbench.
- This Teyi sheet contains multiple companies + corporate public emails: background-check each one, notify whether they qualify, send development letters, and insert them into the workbench.
- This Teyi sheet contains one company + multiple contacts: after pulling company data from the workbench, write a letter tailored to each contact by job title, and insert the contacts.
- Ingest this country report into the workbench, then audit the data quality.
- Run the next follow-up wave for our US customers, handle bounces and advance statuses.
- Sync the Teyi CRM: export 已建档 customers and write back the processing results.

## Portability Notes (Qoder Plugin → Codex Plugin)

| Qoder plugin | Codex plugin |
|---|---|
| `.qoder-plugin/plugin.json` | root `plugin.json` (`$schema: .../plugin.schema.json`) + optional `.codex-plugin/plugin.json` |
| `.mcp.json` with `type: http` | `.mcp.json` with `command: node` + `args: ["mcp/http-bridge.mjs"]` (stdio bridge to the same HTTP endpoint) |
| `qoder.md` | `AGENTS.md` (project-level instructions) |
| `agents/*.md` (YAML frontmatter) | `agents/*.toml` (`name` / `description` / `developer_instructions`); copy to `.codex/agents/` |
| manifest-listed `skills` / `commands` | skills auto-discovered from root `skills/`; no slash commands; trigger with `$<skill>` |
| `/lqhd-company-flush` slash command | `$lqhd-teyi-crm-sync` skill trigger |
| Qoder's Browser Agent | connected browser / browser agent via Codex browser tooling / connectors |
| `/<agent-name>` manual trigger | dispatch custom subagents by `name`; `/subagents` to inspect threads |
