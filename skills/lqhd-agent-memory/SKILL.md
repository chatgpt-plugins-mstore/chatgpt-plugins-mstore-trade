---
name: lqhd-agent-memory
description: Read and write the LEAD AGENT'S OWN long-term memory in the LQHD workbench over MCP. Memory is a TOML document stored in the agent's own domain (lqhd-finder-team-lead); always read first, merge locally, then write the full document back. Never stores customer data, secrets or another agent's memory, and never uses local files. Use when durable facts, decisions, preferences or operating rules about this agent must survive across sessions.
---
# Agent Long-Term Memory (TOML, Own Domain)

## Scope (hard rules)

- **Domain**: `lqhd-finder-team-lead` only. This is the agent's own domain — never request, read or write any other domain, and never let a subagent use this skill.
- **Content**: durable information about **this agent itself** — its working style, confirmed preferences, decisions and operating rules that should survive future sessions.
- **Never store**: customer/company records, names, emails, phone numbers, credentials, secrets, transient task state, or anything belonging to another agent. Customer data belongs in the workbench customer tools; user company profile belongs in `user-profile`; mail rules, signature and templates belong in their own workbench keys.
- **MCP only**: no local memory files, no project directories, no filesystem fallback. If the MCP interface is unavailable, say so and stop — do not invent memory.

## MCP contract

| Operation | Tool | Parameters | Result |
|---|---|---|---|
| Read | `get-agent-memory` | `{ "domain": "lqhd-finder-team-lead" }` | `{ domain, content, updatedAt }`, or `found: false` / empty content when no memory exists yet |
| Write | `set-agent-memory` | `{ "domain": "lqhd-finder-team-lead", "content": "<full TOML document>", "mode": "overwrite" }` | `{ ok, updatedAt }` |

- `content` is ALWAYS a complete TOML document, never a fragment. Do not use partial updates on the backend side.
- Write with `mode: "overwrite"` only, after a local read–merge. Never overwrite a document you have not just read.
- If the runtime does not expose these exact tool names, locate the workbench MCP read/write pair for agent memory by tool name and description. Never substitute `get-app-data` / `upsert-app-data`, and never fall back to a local file.

## TOML document format (v1)

```toml
version = 1
domain = "lqhd-finder-team-lead"
updated_at = "2026-12-03T14:20:00+08:00"

[identity]
role = "Lead of the LQHD foreign trade client development team"

[[facts]]
id = "f-001"
content = "The user wants all outbound emails written in English only."
source = "user instruction 2026-12-03"
created_at = "2026-12-03"

[[decisions]]
id = "d-001"
content = "Check the workbench signature before drafting; skip the signature block when enabled."
source = "user instruction 2026-12-03"
created_at = "2026-12-03"

[[preferences]]
id = "p-001"
content = "Keep chat replies in the user's language; email copy stays in English."
source = "user instruction 2026-12-03"
created_at = "2026-12-03"
```

Rules: `version = 1` and the fixed `domain` are mandatory; `updated_at` and all `created_at` values are quoted ISO strings; `id` values are unique within their section (`f-NNN` / `d-NNN` / `p-NNN`); sections may be empty. Use quoted strings or `"""..."""` for multi-line values. No duplicate keys, no unquoted dates, no nested tables other than `[identity]` and the `[[facts]]` / `[[decisions]]` / `[[preferences]]` arrays.

## Workflow

1. **Read first** — call `get-agent-memory` with the own domain, even for an update. An empty/`found: false` result means a fresh v1 document.
2. **Validate what you read** — if the stored content is not valid TOML, report it to the user and stop; never silently replace it.
3. **Merge locally** — add or update only the relevant entry, preserve all existing entries and IDs, and do not duplicate equivalent content. If the same `id` exists, update that entry; otherwise assign the next free ID.
4. **Write back** — call `set-agent-memory` with the complete merged TOML document and `mode: "overwrite"`.
5. **Verify** — read back once and confirm the new entry is present. Report success briefly; do not dump the whole memory unless the user asks.

## When to use / when not to use

- Use when the user explicitly asks to remember something about **this agent** (e.g. "记住：…", "remember that you…"), or when a durable operating rule about the agent has been confirmed.
- Use when the user asks what this agent remembers about itself.
- Do not use for one-off task details, customer or prospect information, company profiles, mail rules/signatures/templates, or another agent's memory.
- Deletion only on an explicit user request: confirm, then write a v1 document with the three sections empty.
