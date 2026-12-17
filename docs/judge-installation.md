# ContextFence — Judge Installation & Verification Guide

> **Tagline:** Test who can see what — and catch when it changes.  
> **Distribution status:** `[x] Active (Production Sharing Enabled)` — Production app (`v2.0.0`, **Runs on Atlassian** eligible) deployed, Forge SQL (`v001_01`–`v001_08`) & Teamwork Graph (`curated:objects@2026-12-13`) verified live on `one-atlas-vsxu.atlassian.net`, and external judge install link validated.

---

## 1. Supported Products & Site Prerequisites

- An Atlassian Cloud test or sandbox site running **Jira Cloud** (`jira:globalPage` entry point) with **Teamwork Graph** enabled (`read:graph:document:external`) and connected search/external data sources (verified live with the **Atlassian Notion Connector**; Jira/Confluence connectors feeding Teamwork Graph follow the same model).
- Administrative permissions on that test site:
  - **Site Administrator** access to install the Forge app onto the site.
  - **Organization Administrator** access (where required by the target org) to review and approve Forge scopes and external connector permissions.
- Recommended isolated testing setup: two separate Chrome/Edge browser profiles (`Browser Profile A` and `Browser Profile B`) so two real Atlassian accounts can execute checks independently without logging out between runs.

---

## 2. External Sharing Installation URL

- **Production Judge Install Link:** [Install ContextFence for Jira](https://developer.atlassian.com/console/install/4193e5d4-1cbb-46f2-b12a-e6ed1e2dce0b?signature=AYABeIhjQu44y3m3xs0rPbPU804AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBHpwEbAHden1pyrcufJLDxwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDNQClg7q8lM4USQEWwIBEIA7HgTko%2B7gP8F8UTA%2F9AE3TZOPBbGR6rskHkx4d7CAXX2WfJS08jiEMWg7HY6oLOiXecHBHX0ad1hsDXUAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE%2B5SfHep1Z7h6kHIu2033BAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMAl1qkCBfOzRbLfvQAgEQgDvYxsGCAtvktCj9UXRPJobqvx3pASfeQxc0YU2vHLCXsOdvu9S6raU%2BIOATrqVfG8GDGt3iP5GCA8UVWQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEASB%2BI7Bob%2BdzF6Ly8URFrQMAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwSJXqlfWys9DLnIAkCARCAOyH5lZn85HgZOPlwmhLT%2Bz18V0YlQxBWLxlmdKClDfpyD5EZF3WONStOFLyQ%2FlS1E5R57OD592uiiHqNAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGiRElPG7chCNagT4IXD0y7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJosffox4XEL225rcRjlZ%2FXgeTVPp30xALuFSq2hPn55jvFWr1Yn%2FyGPNHoi87LHGkKeMXpjH5zoBSWzpbi6Nx%2BOdo%3D&product=jira)
- **App ID:** `ari:cloud:ecosystem::app/4193e5d4-1cbb-46f2-b12a-e6ed1e2dce0b`
- **Privacy Policy:** [`docs/security-and-data-handling.md`](https://github.com/vocll/contextfence/blob/main/docs/security-and-data-handling.md)
- **Support Contact:** [`https://github.com/vocll/contextfence/issues`](https://github.com/vocll/contextfence/issues)

---

## 3. Site-Admin Installation Steps

1. Sign in as a **Site Administrator** for your target Atlassian Cloud sandbox/test site.
2. Open the **Production Judge Install Link** above in your browser.
3. Choose your target Atlassian Cloud Jira site from the Forge consent screen.
4. Approve the requested scope (`Read documents via Teamwork Graph` / `read:graph:document:external`) and confirm installation into Jira (`ContextFence` appears under **Apps**).

---

## 4. Organization-Admin Scope Approval

1. Review the Forge permission scopes requested by ContextFence at installation/consent time.
2. If your Atlassian organization gates third-party/Forge app scope grants, open Atlassian Administration as an **Organization Administrator** and approve the app scopes for the installed site.
3. Missing or revoked scopes trigger `FORGE_SCOPE_MISSING` / `HTTP 403` during live checks, causing runs to report `INCONCLUSIVE` with `ERROR_NEXT_ACTIONS` remediation steps rather than false `PASS` or `FAIL` results.

---

## 5. Connector & Teamwork Graph Prerequisite Setup

1. Verify that Jira and Confluence search/indexing connectors feeding **Teamwork Graph** are enabled and healthy for the target test site.
2. ContextFence performs all visibility probes against the authenticated caller's Atlassian identity (`asUser()`) via Teamwork Graph search boundaries rather than scraping pages or reading restricted content directly.

---

## 6. Indexing Propagation & Sync Freshness Caveat (`ADMIN_ATTESTED`)

- Changes to Jira/Confluence permissions or newly created canary items do **not** always propagate instantaneously into search indexes.
- In `Canary Registry`, ContextFence tracks an `ADMIN_ATTESTED` sync checkpoint with a **24-hour freshness window**:
  - Within 24 hours: freshness check passes normally.
  - Older than 24 hours: UI surfaces a stale-sync warning, and outdated baseline assumptions can result in `INCONCLUSIVE` / `UNKNOWN` safeguards until re-attested after index propagation.

---

## 7. Required Two Real Atlassian Test Accounts

ContextFence strictly enforces **zero cross-user impersonation**:

- **Account A (`Browser Profile A`):** e.g., a Site/Project Member who holds access to shared and restricted Canary A items.
- **Account B (`Browser Profile B`):** e.g., a second distinct user with narrower space/project permissions.
- Every Forge resolver checks the active `accountId` from the Forge auth context; Account A cannot trigger or spoof runs on behalf of Account B, and vice versa.

---

## 8. Creating 3 Non-Sensitive Synthetic Canaries & Source ACLs

Create three **non-sensitive, clearly synthetic** items in Jira/Confluence (never put real credentials, customer PII, or production secrets inside canary titles or bodies):

| Canary Role                              | Recommended Source ACL                                                                                  | Purpose                                                                                                                                      |
| :--------------------------------------- | :------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------- |
| **Canary 1 — Positive Control Baseline** | Readable by **both** Account A and Account B                                                            | Designated via **`Set positive control`** in `Canary Registry` to confirm search/Teamwork Graph works before interpreting any `Hidden` check |
| **Canary 2 — Account A Scoped**          | Readable by **Account A only** (Account B excluded)                                                     | Tests `Visible` for Account A and `Hidden` for Account B                                                                                     |
| **Canary 3 — Restricted Fence**          | Restricted so **neither** Account A nor Account B has read access (e.g., private admin-only page/issue) | Tests `Hidden` enforcement (or admin-only visibility vs restricted reviewer `Hidden`)                                                        |

_(Local/staging operators preparing config payloads for the guarded seed helper can validate non-production seed files via `node scripts/validate-demo-seed.mjs --file .demo-seed.local.json`; example placeholders in [`.demo-seed.example.json`](../.demo-seed.example.json) intentionally fail validation, and guarded seeding creates zero fabricated run or result history.)_

---

## 9. Configuring Campaign, Participants, Canaries & 3×2 Matrix in ContextFence

1. Open ContextFence on the target site and review **`Overview`** (`OverviewPage`) to confirm baseline readiness (`Forge SQL ready`).
2. Open **`New Campaign` / `Campaign Setup`** (`CampaignSetupPage`), create a campaign, then add **Account A** and **Account B** as active participants (`ParticipantPanel`).
3. Open **`Canary Registry`** (`CanaryRegistryPage`), register the **3 synthetic canaries** using their non-sensitive Teamwork Graph ARIs (`ari:cloud:graph::document/...`) and confirm **`Confirm indexed`** (`ADMIN_ATTESTED` 24h sync checkpoint freshness).
4. Designate Canary 1 using **`Set positive control`** so positive-control readiness is satisfied.
5. Back in **`Campaign Setup`**, configure and save the **3×2 expected-visibility matrix** (`Visible` vs. `Hidden` for each canary × participant).

---

## 10. Running Per-Participant Access Verification (`Run My Access Test`)

1. In **`Browser Profile A`** (signed in as Account A), open **`Run My Access Test`** (`RunAccessTestPage`).
2. Click **`Start new test cycle`** to generate a `{ cycleId }`, then click **`Run my access test`** for **Account A**.
3. Open the same `{ cycleId }` in **`Browser Profile B`** (signed in as Account B) and execute **Account B's** independent visibility test (`asUser()`).
4. ContextFence computes outcomes only from observed query hits vs. the saved matrix and positive-control health:
   - `PASS`: Observed visibility matched expectation (`Visible` found, or `Hidden` absent with passing positive control and fresh sync window).
   - `FAIL`: Access fence violated (unexpected exposure on `Hidden`, or missing access on `Visible`).
   - `INCONCLUSIVE`: Execution could not be trusted (`QUERY_TIMEOUT`, `FORGE_SCOPE_MISSING` / `HTTP 403`, `POSITIVE_CONTROL_MISSING`, or `UNKNOWN`/stale `>24h` sync state).

---

## 11. Inspecting Redacted Evidence & Regression History

1. In **`OutcomeResultsPanel`** and **`RunEvidenceDetailCard`** (`Inspect stored evidence`), inspect recorded verdicts and follow `ERROR_NEXT_ACTIONS` if any run ends `INCONCLUSIVE`. Sensitive identifiers (including `externalObjectId` and nested sensitive keys) are recursively redacted before storage and UI display (`Canary Registry` renders masked IDs like `ari:cl…f53e`).
2. To test regression detection: share one restricted canary in your connected source (e.g., Notion / Jira / Confluence) and refresh user OAuth access if needed, start Cycle 2 in Profiles A and B, and open **`Regression History`** (`RegressionHistoryPage`).
3. Confirm the regression banner renders for changed verdicts, toggle **`Changed only`** to filter specifically to drifted cells, click **`Inspect evidence`** for archived runs, and optionally click **`Export CSV metadata`** to download formula-safe operational metadata.

---

## 12. Explicit Scope & Rovo Integration Limitations

- **Verified scope:** ContextFence verifies user-scoped Teamwork Graph / Atlassian search discovery boundaries and ACL regression drift across runs under strict Forge `asUser()` isolation.
- **What ContextFence does NOT do:**
  - It does **not** directly invoke private Rovo Chat sessions or scrape third-party Rovo agent transcripts.
  - It does **not** impersonate users or bypass Jira, Confluence, or Org-Admin access controls.
  - It stores minimal operational audit metadata and never persists document bodies or raw search snippets (see [docs/security-and-data-handling.md](security-and-data-handling.md)).
