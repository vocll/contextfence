# ContextFence — Demo Runbook

> **Tagline:** Test who can see what — and catch when it changes.  
> **Live rehearsal status:** `[!] Pending` — This runbook matches the implemented ContextFence UI and backend contracts, but live timing and tenant execution remain unverified until Forge CLI setup (`002`), target test site provisioning (`003`), Teamwork Graph API validation (`030`), and staging/production deployment (`082`–`090`) are completed.

---

## 1. Placeholders to Replace Before Rehearsal

Replace every placeholder below with verified values from your staging/demo test site (never commit real secrets or `.demo-seed.local.json` to git):

| Placeholder                    | Description                                                                                       |
| :----------------------------- | :------------------------------------------------------------------------------------------------ |
| `<PENDING_ATLASSIAN_SITE_URL>` | Target Jira/Confluence Cloud test site URL                                                        |
| `<PENDING_TEST_PROFILE_A>`     | Isolated Browser Profile A logged in as Real User A (e.g. Workspace Lead)                         |
| `<PENDING_TEST_PROFILE_B>`     | Isolated Browser Profile B logged in as Real User B (e.g. Restricted Contributor)                 |
| `<PENDING_CANARY_ARIs>`        | Non-sensitive synthetic Jira/Confluence ARIs configured for the 3 demo canaries                   |
| `<PENDING_ACL_TOGGLE_TARGET>`  | Specific synthetic Confluence page or Jira issue whose ACL is toggled between Cycle 1 and Cycle 2 |
| `<PENDING_RECORDING_URL>`      | Final public demo recording URL (< 5 minutes)                                                     |

---

## 2. Pre-Demo Environment & Guarded Seed Checklist

1. **Confirm zero production contamination:**
   - Guarded demo seeding (`DemoSeedService` / `assertDemoSeedEnvironmentAllowed`) blocks execution in production environments.
2. **Validate the local demo seed configuration before running seed logic:**
   ```bash
   node scripts/validate-demo-seed.mjs --file .demo-seed.local.json
   ```
   - Use [`.demo-seed.example.json`](../.demo-seed.example.json) as the template (example placeholders intentionally fail validation).
   - Confirmed invariant: guarded seeding creates campaign, participant, 3 synthetic canary, and 3×2 expected-visibility matrix configuration **only** — it creates zero fabricated run, query outcome, or regression history.
3. **Verify connector & baseline ACL state on `<PENDING_ATLASSIAN_SITE_URL>`:**
   - Ensure Confluence/Jira indexing has propagated for all `<PENDING_CANARY_ARIs>`.
   - Ensure Browser Profile A (`<PENDING_TEST_PROFILE_A>`) and Browser Profile B (`<PENDING_TEST_PROFILE_B>`) are logged into two separate browser sessions so ContextFence executes every test strictly as the signed-in user (`asUser()`, never impersonation).
   - Check that at least one canary visible to both participants is designated as a positive control so `POSITIVE_CONTROL_MISSING` cannot mask `DENY` checks.

---

## 3. Target 4:35 Demo Script (Mapped to Implemented Screens)

### 0:00–0:45 — Overview & Zero-Impersonation Thesis (`OverviewPage`)

- Open ContextFence on `<PENDING_ATLASSIAN_SITE_URL>` (`Overview` in the sidebar).
- State the problem: teams using Rovo / Teamwork Graph permissions need repeatable verification of who can discover sensitive vs. shared items — without cross-user impersonation.
- Highlight:
  - Active campaign status badge in the topbar/overview.
  - Positive-control readiness summary and the 24-hour `ADMIN_ATTESTED` sync freshness indicator.

### 0:45–1:45 — Campaign Setup (`CampaignSetupPage` & `ParticipantPanel`)

- Navigate to `Campaign Setup`.
- Show the configured campaign and the two enrolled real accounts (`Participant A` and `Participant B`) in `ParticipantPanel`.
- Emphasize privacy & security posture: ContextFence stores minimal operational metadata and never impersonates users or scrapes document bodies/snippets.

### 1:45–2:30 — Canary Registry & 3×2 Matrix (`CanaryRegistryPage` & `VisibilityMatrixPanel`)

- Navigate to `Canary Registry`.
- Show the 3 non-sensitive synthetic canaries (one shared positive-control baseline + two restricted/scoped items).
- Show the **`Set positive control`** / **`Unset positive control`** toggle and the 24-hour sync freshness status (`ADMIN_ATTESTED` window).
- Open `VisibilityMatrixPanel` to show the saved 3×2 expected-outcome matrix (`ALLOW` vs. `DENY` per participant × canary).

### 2:30–3:30 — Execute Access Tests Under Strict User Identity (`RunAccessTestPage`, `OutcomeResultsPanel`, `RunEvidenceDetailCard`)

- Navigate to `Run Access Test`, start a test cycle (producing `{ cycleId }`), and run **Participant A's** check in `<PENDING_TEST_PROFILE_A>`.
- Switch to `<PENDING_TEST_PROFILE_B>`, open ContextFence to the same `{ cycleId }`, and run **Participant B's** independent check (`asUser()`).
- Inspect `OutcomeResultsPanel` and `RunEvidenceDetailCard`:
  - Show `PASS`, `FAIL`, and `INCONCLUSIVE` classifications.
  - Show that raw sensitive fields (including `externalObjectId` and nested sensitive keys) remain redacted in stored audit evidence and UI views.

### 3:30–4:35 — Regression Detection & Metadata Export (`RegressionHistoryPage`)

- On `<PENDING_ATLASSIAN_SITE_URL>`, update the ACL on `<PENDING_ACL_TOGGLE_TARGET>` to simulate an accidental permission drift (wait briefly for index update if required).
- Start Cycle 2 and run checks again in Profiles A and B.
- Open `Regression History`:
  - Highlight the regression banner when an item's access state changes across cycles.
  - Toggle the **`Changed only`** filter to isolate drifted canary × participant cells.
  - Export formula-safe CSV metadata (`csvExport.ts`) to demonstrate audit-ready reporting without exposing document content.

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

| Condition / Error Code                   | Cause                                                                                 | Live Fallback / Next Action                                                                                             |
| :--------------------------------------- | :------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------- |
| `QUERY_TIMEOUT`                          | Upstream Teamwork Graph query timed out                                               | Recorded honestly as `INCONCLUSIVE`; retry the single participant run after confirming index propagation.               |
| `FORGE_SCOPE_MISSING` / `HTTP 403`       | Missing org/site Forge scope approval or revoked connector access                     | Ask org/site admin to approve scopes and confirm connector status (`ERROR_NEXT_ACTIONS`).                               |
| `POSITIVE_CONTROL_MISSING`               | No accessible baseline canary designated or baseline failed                           | Use **`Set positive control`** in `Canary Registry` on a shared synthetic item before relying on `DENY` assertions.     |
| `UNKNOWN` / Stale checkpoint (`> 24h`)   | Sync checkpoint older than 24 hours (`ADMIN_ATTESTED` expired)                        | Re-verify Jira/Confluence sync status in `Canary Registry` so freshness is within 24 hours, then re-run the test cycle. |
| Index propagation delay after ACL toggle | Atlassian search index has not yet reflected `<PENDING_ACL_TOGGLE_TARGET>` ACL change | Allow 60–90s buffer and re-run Cycle 2; never fake outcomes or seed synthetic result history.                           |
