---
name: mskit-trade-report
description: Produce an individual customer report for potential overseas trade customers. Verify company legitimacy, business status, product fit and market reputation from public sources, flag risks, and save the structured report under <country>/<company>公司报告.md in the project root. Use when the user asks to check, verify or investigate a foreign buyer or customer before outreach, or when an individual customer report needs to be generated.
allowed-tools: mcp__mskit-mcp-trade__*
---

# Customer Report

Conduct background investigations on potential overseas trade customers, verifying their authenticity, business status, and cooperation risks, so as to provide credible evidence for subsequent customer profiling and outreach emails.

## Profile Gate (hard gate)

Before doing any work in this skill, verify the user's own company profile **only via the workbench MCP**: call `get-app-data` with `key: "user-profile"`, `raw: true`. There is no local file fallback — never read, create or write `<working directory>/profile/` or `profile/profile.md`. Valid = real company identity and products are present; missing, empty, or an unfilled template skeleton is **not** valid.

- **If MCP is unavailable, the key is absent, or the profile is invalid: refuse to work.** Do not source leads, score customers, draft/send emails, ingest data, sync CRM, or produce any deliverable. Return only a short refusal ("拒绝工作：工作台没有有效的用户画像（AppData user-profile）。请提供企业简介 / 产品目录 / 官网资料，我会通过 MCP 写入画像后继续。"). The only permitted action is to ask for company materials so the main agent can run `mskit-trade-profile`; never auto-generate a profile from nothing.
- Only after a valid profile exists in AppData may this skill proceed. This gate overrides the rest of this skill.

## When to Use

- The user requests a background check, verification, or investigation of a specific overseas customer/buyer
- The orchestrating agent or a specialist subagent needs to validate the credibility of a lead during the workflow
- Assessing whether a customer is worth investing resources in before outreach

## Investigation Dimensions

| Dimension | Items to Verify | Primary Sources |
|------|---------|---------|
| Company Entity | Registered name, founding date, location, legal entity | Corporate registry information, official website |
| Business Status | Core products, scale, revenue/employee magnitude, business activity | Official website, industry directories, B2B platforms |
| Trade Records | Import/export records, procurement categories and frequency | Customs/trade data (if available) |
| Market Reputation | Reviews, disputes, negative news, certifications and qualifications | Public news, industry review platforms |
| Risk Signals | Inconsistent information, abnormal complaints, records of dishonesty | Cross-source comparison |

## Workflow

1. **Identify the target**: Confirm the company name, country/region, and known leads of the entity to be investigated
2. **Multi-dimensional search**: Search public information item by item across the dimensions in the table above, recording sources
3. **Cross-verification**: Corroborate key fields with at least two sources
4. **Flag risks**: Clearly mark inconsistent, missing, or negative information
5. **Structured output**: Output according to the template, distinguishing facts from inferences
6. **Save to disk**: Write the report under the **user's current working directory** following the unified archiving convention `<working directory>/<country>/<company>公司报告.md` (see the next section for details)

## Output File (Individual Customer Background Report)

All company background reports use one unified archiving convention under the **user's current working directory** (the root of the workspace where the user is using this plugin, not the plugin installation directory):

- Path: `<user's current working directory>/<国家>/<公司名>公司报告.md` — the project root holds ONLY country-code directories (`<CC>/`), never a `countries/` wrapper
  - `<国家>` is the two-letter ISO country code in uppercase (e.g. `US`, `DE`, `AU`); if the country cannot be determined, use `MULTI`
  - `<公司名>公司报告.md` uses the company's real name, e.g. `US/Altius Manufacturing公司报告.md`; strip filesystem-hostile characters (`/ \ : * ? " < > |`) from the name
- If the `<国家>/` directory does not exist, create it before writing; this directory also holds that country's `companies.json` registry and `search-list/` subfolder
- Each report corresponds to one customer; when the same customer is investigated again, overwrite to keep the latest version — if the user wants history preserved, suffix the filename with the date (`...公司报告-2026-11-27.md`)
- This is a background report for an **individual customer**; the country search report (aggregated lead intelligence) goes to `<CC>/search-list/LQHD_<CC>_Lead_Report_<YYYY-MM-DD>.md` and is handled by `mskit-trade-search` / `mskit-trade-report-agent` — the two are different

## Output Template

Load `references/company-background-report-template.md` and fill it in verbatim; do not invent a different section structure. The template defines the required evidence table, six-dimension fit score, independent p1/p2/p3 credibility, source log and fact / inference / to-be-confirmed split. Save the finished report using the path convention above.

## Notes

- Use only publicly available information, and comply with data compliance and privacy requirements in the target region
- Strictly distinguish "facts" from "inferences"; inferences must be labeled as such
- Mark fields that cannot be verified as "to be verified"; never fabricate companies, contacts, or trade data
- Indicate the source and retrieval date for each piece of information wherever possible

## References

| Template | File | Use when |
|----------|------|----------|
| Individual customer background report（背调报告） | `references/company-background-report-template.md` | A single buyer is investigated; output to `<CC>/<公司名>公司报告.md` |

Always load the matching template from `references/` rather than reconstructing the report structure from memory. Country / regional lead reports（地区报告）are handled by `mskit-trade-search`, with their template at `../mskit-trade-search/references/country-lead-report-template.md`; `mskit-trade-report-agent` loads that template for regional intelligence reports.
