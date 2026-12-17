# ContextFence — Judge Installation & Verification Guide

> **Tagline:** Test who can see what — and catch when it changes.  
> **Distribution status:** `[!] Pending` — This guide documents the end-to-end verification sequence matching ContextFence's implemented resolvers and UI. Production external-sharing distribution (`111`) and external browser verification (`112`) depend on Forge CLI authentication (`002`), target test site provisioning (`003`), Teamwork Graph API validation (`030`), and production deployment (`108`).

---

## 1. Supported Products & Site Prerequisites

- An Atlassian Cloud test or sandbox site running **Jira Cloud** and/or **Confluence Cloud** where **Teamwork Graph** search indexing is enabled.
- Administrative permissions on that test site:
  - **Site Administrator** access to install the Forge app onto the site.
  - **Organization Administrator** access (where required by the target org) to review and approve Forge scopes and connector permissions.
- Recommended isolated testing setup: two separate Chrome/Edge browser profiles (`Browser Profile A` and `Browser Profile B`) so two real Atlassian accounts can execute checks independently without logging out between runs.

---

## 2. External Sharing Installation URL

- **Production Judge Install Link:** `<PENDING_EXTERNAL_SHARING_LINK>`
- **Availability:** Unavailable until production Forge deployment (`108`) and Forge External Sharing (`111`) are completed. Do not attempt to guess or construct an install URL manually.

---

## 3. Site-Admin Installation Steps

1. Sign in as a **Site Administrator** for your target Atlassian Cloud sandbox/test site.
2. Open `<PENDING_EXTERNAL_SHARING_LINK>` in your browser.
3. Choose your target Atlassian Cloud site from the Forge consent screen.
4. Confirm installation into the Jira/Confluence site context where ContextFence will be opened.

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

| Canary Role                              | Recommended Source ACL                                                                                  | Purpose                                                                                                                                    |
| :--------------------------------------- | :------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------- |
| **Canary 1 — Positive Control Baseline** | Readable by **both** Account A and Account B                                                            | Designated via **`Set positive control`** in `Canary Registry` to confirm search/Teamwork Graph works before interpreting any `DENY` check |
| **Canary 2 — Account A Scoped**          | Readable by **Account A only** (Account B excluded)                                                     | Tests `ALLOW` for Account A and `DENY` for Account B                                                                                       |
| **Canary 3 — Restricted Fence**          | Restricted so **neither** Account A nor Account B has read access (e.g., private admin-only page/issue) | Tests `DENY` enforcement for both accounts                                                                                                 |

_(Local/staging operators preparing config payloads for the guarded seed helper can validate non-production seed files via `node scripts/validate-demo-seed.mjs --file .demo-seed.local.json`; example placeholders in [`.demo-seed.example.json`](../.demo-seed.example.json) intentionally fail validation, and guarded seeding creates zero fabricated run or result history.)_

---

## 9. Configuring Campaign, Participants, Canaries & 3×2 Matrix in ContextFence

1. Open ContextFence on the target site and review **`Overview`** (`OverviewPage`) to confirm baseline readiness.
2. Open **`Campaign Setup`** (`CampaignSetupPage`) and confirm or create a campaign, then add **Account A** and **Account B** as active participants (`ParticipantPanel`).
3. Open **`Canary Registry`** (`CanaryRegistryPage`) and register the **3 synthetic canaries** using their non-sensitive synthetic markers/identifiers and confirm the **`ADMIN_ATTESTED`** sync checkpoint freshness.
4. Designate Canary 1 using **`Set positive control`** so positive-control readiness is satisfied.
5. In **`VisibilityMatrixPanel`**, configure and save the **3×2 expected-visibility matrix** (`ALLOW` vs. `DENY` for each canary × participant).

---

## 10. Running Per-Participant Access Verification (`Run Access Test`)

1. In **`Browser Profile A`** (signed in as Account A), open **`Run Access Test`** (`RunAccessTestPage`).
2. Start a new test cycle to generate a `{ cycleId }`, then run **Account A's** visibility test.
3. Open the same `{ cycleId }` in **`Browser Profile B`** (signed in as Account B) and execute **Account B's** independent visibility test (`asUser()`).
4. ContextFence computes outcomes only from observed query hits vs. the saved matrix and positive-control health:
   - `PASS`: Observed visibility matched expectation (`ALLOW` found or `DENY` absent with passing positive control).
   - `FAIL`: Access fence violated (unexpected exposure on `DENY` or missing access on `ALLOW`).
   - `INCONCLUSIVE`: Execution could not be trusted (`QUERY_TIMEOUT`, `FORGE_SCOPE_MISSING` / `HTTP 403`, `POSITIVE_CONTROL_MISSING`, or `UNKNOWN`/stale `>24h` sync state).

---

## 11. Inspecting Redacted Evidence & Regression History

1. In **`OutcomeResultsPanel`** and **`RunEvidenceDetailCard`**, inspect recorded verdicts and follow `ERROR_NEXT_ACTIONS` if any run ends `INCONCLUSIVE`. Sensitive identifiers (including `externalObjectId` and nested sensitive keys) are recursively redacted before storage and UI display.
2. To test regression detection: toggle the ACL on one synthetic canary in Jira/Confluence, wait briefly for search indexing, run Cycle 2 in Profiles A and B, and open **`Regression History`** (`RegressionHistoryPage`).
3. Confirm the regression banner renders for changed verdicts, toggle **`Changed only`** to filter specifically to drifted cells, and optionally click CSV export to download formula-safe operational metadata.

---

## 12. Explicit Scope & Rovo Integration Limitations

- **Verified scope:** ContextFence verifies user-scoped Teamwork Graph / Atlassian search discovery boundaries and ACL regression drift across runs under strict Forge `asUser()` isolation.
- **What ContextFence does NOT do:**
  - It does **not** directly invoke private Rovo Chat sessions or scrape third-party Rovo agent transcripts.
  - It does **not** impersonate users or bypass Jira, Confluence, or Org-Admin access controls.
  - It stores minimal operational audit metadata and never persists document bodies or raw search snippets (see [docs/security-and-data-handling.md](security-and-data-handling.md)).
