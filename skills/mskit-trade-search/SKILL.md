---
name: mskit-trade-search
description: Search and discover potential overseas trade customers by industry, target market, company size and purchasing behavior. Build structured, deduplicated and tiered buyer lead lists. Use when the user asks to find, source or expand overseas customer or buyer leads.
allowed-tools: mcp__mskit-mcp-trade__*
---

# Overseas Customer Lead Search

Systematically discover potential overseas buyers by industry, target market, and customer characteristics, producing a structured, deduplicated, and tiered list of customer leads.

## Profile Gate (hard gate)

Before doing any work in this skill, verify the user's own company profile **only via the workbench MCP**: call `get-app-data` with `key: "user-profile"`, `raw: true`. There is no local file fallback — never read, create or write `<working directory>/profile/` or `profile/profile.md`. Valid = real company identity and products are present; missing, empty, or an unfilled template skeleton is **not** valid.

- **If MCP is unavailable, the key is absent, or the profile is invalid: refuse to work.** Do not source leads, score customers, draft/send emails, ingest data, sync CRM, or produce any deliverable. Return only a short refusal ("拒绝工作：工作台没有有效的用户画像（AppData user-profile）。请提供企业简介 / 产品目录 / 官网资料，我会通过 MCP 写入画像后继续。"). The only permitted action is to ask for company materials so the main agent can run `mskit-trade-profile`; never auto-generate a profile from nothing.
- Only after a valid profile exists in AppData may this skill proceed. This gate overrides the rest of this skill.

## When to Use

- The user requests to find customers, source leads, or filter buyers by market/industry
- There is a need to expand the customer pool or refresh an existing customer list
- The orchestrating agent assigns a lead-discovery stage task

## Search Criteria

Confirm the following information before starting; if any is missing, provide a reasonable default and note it:

| Criterion | Description | Example |
|------|------|------|
| Target Market | Country/region | Germany, North America, Southeast Asia |
| Industry Category | Product or service category | Auto parts, home furnishings, medical devices |
| Customer Type | Importer/wholesaler/retailer/brand owner | Importer |
| Size Range | Revenue or employee magnitude | Medium-sized |
| Quantity | Desired number of leads | 20 leads |

## Search Channels

- Public corporate information and industry directories
- Customs/trade data (if available)
- Company official websites and official social media
- B2B platforms and industry exhibition directories

## Workflow

1. **Break down criteria**: Decompose the user's requirements into searchable keywords and filter conditions
2. **Multi-channel search**: Collect candidate customers by channel, recording sources
3. **Cross-check**: Verify key fields such as company name, country, core products, and official website
4. **Deduplicate and tier**: Deduplicate by company entity, and label lead quality as A/B/C
5. **Workbench existence check (before any company report)**: **Workbench existence gate (hard gate before any company report)**: whenever a list of companies is obtained — a Teyi company list, a country search lead list, or any batch where individual company reports are about to be generated — query the workbench via MCP FIRST. Pull every customer of that country with `list-customers` (`country: <CC>`, `limit: 200`, paginate `offset` until `offset + count >= total`; when a country code is unavailable use `query-customers` with `query: <company name>` per company), then match by the normalized company key (uppercase, keep only Unicode letters/digits — the same rule as the workbench `companyKey`), cross-checked with domain and public email. **Remove every company already present in the workbench from the worklist: do NOT generate a company report, do NOT send outreach, do NOT ingest it again.** Report the excluded companies (name + `indexCode`) to the user. If MCP is unavailable or the query fails, state so honestly and **stop the company-report step for that batch** — never assume "not in the database" and generate reports anyway. The local `<CC>/companies.json` registry is a second, separate gate for already-written report files; it does not replace the workbench check.
6. **Structured output**: Output according to the template below

## Output Template

| # | Company Name | Country/Region | Core Products | Company Size | Website | Contact Leads | Tier | Source | Credibility |
|---|---------|----------|---------|---------|------|-----------|------|------|-------|
| 1 | ... | ... | ... | ... | ... | ... | A/B/C | ... | High/Medium/To be verified |

Attached: notes on search criteria, quantity and tier distribution, and data limitation caveats.

## Notes

- Never fabricate contact names, emails, or phone numbers; mark as "to be supplemented" when no reliable source exists
- Comply with data compliance requirements in the target region, and use only publicly available information
- Indicate the source and retrieval date for each lead
- A country search report may list all discovered leads, but before generating individual company reports for any of them the workbench existence gate above MUST be applied — already-in-DB companies are excluded from company-report generation
- When a lead list is aggregated into a country/regional intelligence report, load this skill's `references/country-lead-report-template.md` and keep its 17-column CSV-ready table intact for workbench ingestion
- Distinguish "facts" from "inferences"

## References

| Template | File | Use when |
|----------|------|----------|
| Country search report（按国家搜索的报告） | `references/country-lead-report-template.md` | Multiple leads are aggregated into one country search report; output to `<CC>/search-list/LQHD_<CC>_Lead_Report_<YYYY-MM-DD>.md`, with the 17-column CSV-ready table in section 8 for workbench ingestion |

Load `references/country-lead-report-template.md` in full instead of reconstructing a country report structure from memory. The template is also loaded by `mskit-trade-report-agent` when it produces regional intelligence reports.
