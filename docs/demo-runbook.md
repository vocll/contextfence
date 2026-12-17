# ContextFence — Demo Runbook

> **Tagline:** Test who can see what — and catch when it changes.  
> **Live rehearsal status:** `[~] Verified Environment Ready` — Live Forge CLI setup (`002`), target Enterprise demo site (`one-atlas-vsxu.atlassian.net`), Notion connector (`d42e6e7d-f34b-4caf-bae7-f8edcd0bf7fc`), Teamwork Graph live probe (`curated:objects@2026-12-13`), 2-user baseline (`PASS`) -> real Notion ACL drift -> Cycle 2 regression (`FAIL / UNEXPECTED_DOCUMENT_ACCESS`), `staging`/`production` deployments, and Judge external sharing (`111`–`112`) are all verified live. Demo rehearsal/recording (`100`–`101`, `113`–`114`) uses this verified flow.

---

## 1. Verified Demo Configuration (Live Site & Non-Sensitive Canaries)

All items below come from our live Atlassian Enterprise demo site (never commit local secrets or `.demo-seed.local.json` to git):

| Configuration Key                   | Verified Value                                                                                                                                                                            |
| :---------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Atlassian Demo Site**             | `https://one-atlas-vsxu.atlassian.net` (`cloudId: 33f9934b-554b-43a7-81a0-5cd8c1c0abed`)                                                                                                  |
| **Account A (Org Admin)**           | `Kalithas S` (`712020:c216aff4-64c5-4f31-b009-d46a361e2754`, `Browser Profile A`)                                                                                                         |
| **Account B (Restricted Reviewer)** | `Restricted Reviewer` (`712020:919ef20d-7fdc-4f51-ac26-7fca8bf886ef`, `Browser Profile B`, non-admin Jira user)                                                                           |
| **Canary 1 (`Positive Control`)**   | `ORG-SHARED-01 Company Handbook` (`ari:cloud:graph::document/activation/27c82320-80d8-454f-ae84-64e5295ea7e9/c5912098-bf22-438c-af9d-1a6ec062f53e`, `provider: notion`)                   |
| **Canary 2 (ACL Drift Target)**     | `FIN-RESTRICTED-01 FY2027 Finance Budget Planning` (`ari:cloud:graph::document/activation/27c82320-80d8-454f-ae84-64e5295ea7e9/e6d2b36b-6bd7-4298-a87d-a4aa6377a5f9`, `provider: notion`) |
| **Canary 3 (Strict Deny Control)**  | `ENG-RESTRICTED-01 Engineering Architecture Notes` (`ari:cloud:graph::document/activation/27c82320-80d8-454f-ae84-64e5295ea7e9/12ddd632-0ecd-43d5-86ff-c3cd7ba0551a`, `provider: notion`) |
| **Public Video Link**               | `<PENDING_RECORDING_URL>`                                                                                                                                                                 |

---

## 2. Pre-Demo Environment & Guarded Seed Checklist

1. **Confirm zero production contamination:**
   - Production sets `DEMO_SEED_ENABLED=false` and `DemoSeedService` / `assertDemoSeedEnvironmentAllowed` permanently blocks seeding in production environments.
2. **Validate the local demo seed configuration before running seed logic:**
   ```bash
   node scripts/validate-demo-seed.mjs --file .demo-seed.local.json
   ```
   - Use [`.demo-seed.example.json`](../.demo-seed.example.json) as the template (example placeholders intentionally fail validation).
   - Confirmed invariant: guarded seeding creates campaign, participant, 3 synthetic canary, and 3×2 expected-visibility matrix configuration **only** — it creates zero fabricated run, query outcome, or regression history.
3. **Verify connector & baseline ACL state on `https://one-atlas-vsxu.atlassian.net`:**
   - Ensure the Notion connector (`ari:cloud:third-party-app::workspace/d42e6e7d-f34b-4caf-bae7-f8edcd0bf7fc`) is `ACTIVE` / `Healthy` in `admin.atlassian.com` and both users have authorized `Rovo Search - Notion` for their permitted Notion pages.
   - Keep `Kalithas S` (`Browser Profile A`) and `Restricted Reviewer` (`Browser Profile B`) in isolated browser sessions so ContextFence executes every test strictly as the signed-in user (`asUser()`, never impersonation).
   - Verify `ORG-SHARED-01 Company Handbook` is designated as the positive control so `POSITIVE_CONTROL_MISSING` cannot mask `DENY` checks.

---

## 3. Target 4:35 Demo Script (Mapped to Implemented Screens)

### 0:00–0:45 — Overview & Zero-Impersonation Thesis (`OverviewPage`)

- Open ContextFence in Jira on `https://one-atlas-vsxu.atlassian.net` (`Overview` in the sidebar).
- State the problem: teams connecting external sources (like Notion) into Atlassian Rovo / Teamwork Graph need repeatable verification of who can discover sensitive vs. shared items — without cross-user impersonation.
- Highlight:
  - Active campaign status badge (`ACTIVE`), `Forge SQL ready` status, and latest cycle outcome (`PASS` / `FAIL`).
  - Positive-control readiness summary (`ORG-SHARED-01`) and the 24-hour `ADMIN_ATTESTED` sync freshness indicator.

### 0:45–1:45 — Campaign Setup (`CampaignSetupPage` & `ParticipantPanel`)

- Navigate to `Campaign Setup`.
- Show `Notion External Access Governance` and the two enrolled real accounts (`Kalithas S` Org Admin and `Restricted Reviewer` Finance Analyst) in `ParticipantPanel`.
- Emphasize privacy & security posture (`Runs on Atlassian`, Forge SQL only): ContextFence stores minimal operational metadata and never impersonates users or scrapes document bodies/snippets.

### 1:45–2:30 — Canary Registry & 3×2 Matrix (`CanaryRegistryPage` & `VisibilityMatrixPanel`)

- Navigate to `Canary Registry`.
- Show the 3 non-sensitive synthetic Notion canaries (`ORG-SHARED-01`, `FIN-RESTRICTED-01`, `ENG-RESTRICTED-01`).
- Show **`Set positive control`** / **`Unset positive control`** and **`ADMIN_ATTESTED`** 24-hour sync freshness status.
- Show `VisibilityMatrixPanel` with the saved `6 / 6` expected-visibility matrix (`Kalithas S`: all `Visible`; `Restricted Reviewer`: `ORG-SHARED-01 = Visible`, `FIN-RESTRICTED-01 = Hidden`, `ENG-RESTRICTED-01 = Hidden`).

### 2:30–3:30 — Execute Access Tests Under Strict User Identity (`RunAccessTestPage`, `OutcomeResultsPanel`, `RunEvidenceDetailCard`)

- Navigate to `Run My Access Test` in Cycle 1 (`50ecde25`):
  - Show `Kalithas S` Cycle 1 baseline `PASS` (`3 PASS`, `0 FAIL`, `0 INCONCLUSIVE`).
  - Switch to **`Browser Profile B`** (`Restricted Reviewer`): show how missing Notion OAuth safely yields `INCONCLUSIVE / POSITIVE_CONTROL_MISSING` before OAuth, then `PASS` (`3 PASS`) after consenting `ORG-SHARED-01` only (`FIN-RESTRICTED-01 = Hidden`, `ENG-RESTRICTED-01 = Hidden`).
  - Click **`Inspect stored evidence`** to verify redacted identifiers (`ari:cl…f53e`, zero document content persisted).

### 3:30–4:35 — Regression Detection & Metadata Export (`RegressionHistoryPage`)

- In Notion (`https://app.notion.com`), share `FIN-RESTRICTED-01 FY2027 Finance Budget Planning` with `deadwalkers008@gmail.com` (`Restricted Reviewer`), refresh Notion OAuth consent (`Select pages`), and run **Cycle 2** (`4ddcaf37`) in Profile B.
- Confirm ContextFence detects the ACL drift (`runId: 804b2f22`) via live Teamwork Graph `curated:objects@2026-12-13` hydration — classifying `FIN-RESTRICTED-01` as **`FAIL` (`UNEXPECTED_DOCUMENT_ACCESS`)** while `ORG-SHARED-01` & `ENG-RESTRICTED-01` remain `PASS`.
- Open **`Regression History`**:
  - Highlight `"Regression introduced: 1 canary document(s) transitioned to FAIL between selected runs."`
  - Toggle **`Changed only`** to isolate the drifted `FIN-RESTRICTED-01` cell (`Hidden / PASS -> Visible / FAIL`).
  - Click **`Export CSV metadata`** to download formula-safe audit metadata cleanly.

---

## 4. `QA-7.10` Under-Two-Minute Smoke Checklist (Target <= 100s)

Use this rapid sanity sequence after staging or production installation:

| Step      | Budget   | Action                                                        | Expected Signal                                                       |
| :-------- | :------- | :------------------------------------------------------------ | :-------------------------------------------------------------------- |
| 1         | 0:15     | Open `Overview` & `Campaign Setup`                            | App loads cleanly; active campaign and 2 participants visible         |
| 2         | 0:30     | Open `Canary Registry` & matrix                               | 3 synthetic canaries visible; positive control set; 3×2 matrix saved  |
| 3         | 0:40     | Start cycle (`Run Access Test`), run Profile A then Profile B | Each profile executes only its own `asUser()` checks; outcomes render |
| 4         | 0:15     | Open `Regression History` & trigger CSV export                | History loads cleanly; `Changed only` toggle and CSV download work    |
| **Total** | **1:40** | Full end-to-end smoke check                                   | Zero uncaught console/UI errors; no cross-participant access leakage  |

---

## 5. Deterministic Failure & Fallback Matrix

If a live Teamwork Graph call or prerequisite degrades during demo/verification, follow ContextFence's built-in `INCONCLUSIVE` and `ERROR_NEXT_ACTIONS` guidance instead of guessing:

| Condition / Error Code                   | Cause                                                                           | Live Fallback / Next Action                                                                                             |
| :--------------------------------------- | :------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------- |
| `QUERY_TIMEOUT`                          | Upstream Teamwork Graph query timed out                                         | Recorded honestly as `INCONCLUSIVE`; retry the single participant run after confirming index propagation.               |
| `FORGE_SCOPE_MISSING` / `HTTP 403`       | Missing org/site Forge scope approval or revoked connector access               | Ask org/site admin to approve scopes and confirm connector status (`ERROR_NEXT_ACTIONS`).                               |
| `POSITIVE_CONTROL_MISSING`               | No accessible baseline canary designated or baseline failed                     | Use **`Set positive control`** in `Canary Registry` on a shared synthetic item before relying on `DENY` assertions.     |
| `UNKNOWN` / Stale checkpoint (`> 24h`)   | Sync checkpoint older than 24 hours (`ADMIN_ATTESTED` expired)                  | Re-verify Jira/Confluence sync status in `Canary Registry` so freshness is within 24 hours, then re-run the test cycle. |
| Index propagation delay after ACL toggle | Atlassian search index has not yet reflected the `FIN-RESTRICTED-01` ACL change | Allow 60–90s buffer and re-run Cycle 2; never fake outcomes or seed synthetic result history.                           |
