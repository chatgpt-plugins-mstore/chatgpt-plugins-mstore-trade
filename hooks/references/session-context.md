# Plugin Context: TradeKit

This session has the **TradeKit** Codex plugin installed, providing a foreign-trade customer development workspace. Skills and subagents are auto-discovered; the main Codex agent orchestrates the seven specialist subagents.

## Who we are

Ningbo Lingqi Hardware (brand LQHD Fastener) — manufacturer and exporter of T-bolts and strut-channel fastening systems since 2005. Certified to ISO 9001 / ISO 14001 / ISO 45001 and IATF 16949. Spec range M5–M140; carbon steel, alloy steel and stainless steel; finishes include hot-dip galvanizing, zinc-nickel and Dacromet. Target buyers overseas: distributors, importers and industrial users of fastening systems.

## The development loop

Own company profile → overseas buyer sourcing by country / industry / company size → customer background checks, fit scoring and priority → four-part English development letters → workbench data entry and audits → follow-up cadence (D0 → D+2 → …) with bounce governance → client / regional intelligence reports.

## Data and systems

- **Workbench** (`mskit-mcp-trade`): single source of truth for the company profile, customers, contacts, email records, templates, SMTP settings and the signature. All reads and writes go through this MCP server — never create local `profile/` or `config/` files. Every tool in this MCP is available to the main agent and to all bundled skills/subagents.
- **Teyi CRM** (et.topease.net): customer records with status labels (e.g. 已建档 → 已背调 / 淘汰); operated in the user's signed-in Edge session.
- **Teyi exports**: company-list and contact-list xlsx sheets that feed the loop.

## Rules to apply from the start

1. A valid company profile in the workbench is mandatory before any customer development work — the only exception is building the profile from materials the user provides.
2. Every outgoing email requires the signature enabled in workbench settings; never hand-write a signature block into the body.
3. Development letters and follow-ups are **English only**; show the full text, get explicit user confirmation, run `dryRun` first, and handle bounces per the hygiene rules.
4. CRM write-backs are confirmation-gated: show the plan (who moves to which status) and proceed only after explicit approval. Never enter passwords or credentials on any page.
5. Skills to reach for: `mskit-trade-profile`, `mskit-trade-search`, `mskit-trade-report`, `mskit-trade-send`, `mskit-trade-template`, `mskit-trade-hygiene`, `mskit-trade-crm`, `mskit-trade-workbench`.
