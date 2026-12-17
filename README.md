# ContextFence

**Test who can see what — and catch when it changes.**

ContextFence is an Atlassian Forge Custom UI application built for **Codegeist 2026** that helps Atlassian site administrators, security reviewers, and QA leads verify Teamwork Graph discovery boundaries across real user accounts — and detect permission drift across test cycles without cross-user impersonation.

> **Current Workspace Status:** All offline backend services, Forge SQL schema/migrations, domain/security tests, React Custom UI pages, accessibility/responsive checks, guarded seed validation, and documentation are implemented and verified locally. Live Forge CLI initialization (`manifest.yml`), Teamwork Graph live API probe verification, staging/production Forge deployment, external sharing links, and the demo video remain `[!] Pending` until Forge CLI login and target Atlassian Cloud sandbox credentials are connected.

---

## Problem & Intended Users

When organizations enable Atlassian search and Teamwork Graph across Jira and Confluence, accidental ACL over-sharing or stale search expectations are easy to miss until sensitive items surface unexpectedly.

ContextFence is designed for:

- **Atlassian Site & Org Administrators** validating space/project permission boundaries before and after configuration changes.
- **Security & Compliance Reviewers** auditing expected `ALLOW` vs. `DENY` visibility across distinct user tiers without relying on insecure impersonation tricks.
- **QA & Release Leads** catching access regressions across cycles with minimal stored metadata.

---

## How ContextFence Works

1. **Campaign & Participants (`Campaign Setup`):** Define a verification campaign and enroll two or more distinct real Atlassian test accounts (e.g., `Browser Profile A` and `Browser Profile B`).
2. **Non-Sensitive Canaries & Matrix (`Canary Registry`):** Register 3 synthetic, non-sensitive canary markers, designate at least one shared item via **`Set positive control`**, attest the 24-hour `ADMIN_ATTESTED` search-sync checkpoint, and save a **3×2 expected visibility matrix** (`ALLOW` vs. `DENY`).
3. **Zero-Impersonation Execution (`Run Access Test`):** Each participant opens the shared `{ cycleId }` in their own browser session and executes checks strictly as themselves via Forge `asUser()`. Cross-user spoofing is rejected at both UI and resolver boundaries.
4. **Evidence & Drift Detection (`Regression History`):** Compare Cycle 1 vs. Cycle 2 outcomes, isolate visibility regressions with the **`Changed only`** filter and regression banner, inspect redacted evidence details, and export formula-safe CSV operational metadata.

---

## Outcome Definitions

ContextFence strictly distinguishes proven outcomes from ambiguous or degraded test conditions:

| Outcome            | Meaning                                                                                                                                                                                                                                        |
| :----------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`PASS`**         | Observed Teamwork Graph visibility matches the saved expectation (`ALLOW` found, or `DENY` absent with a passing positive control and fresh sync window).                                                                                      |
| **`FAIL`**         | Proven boundary violation: a `DENY` canary became discoverable (unexpected leak) or an `ALLOW` canary could not be discovered.                                                                                                                 |
| **`INCONCLUSIVE`** | Check could not be evaluated reliably due to `QUERY_TIMEOUT`, `FORGE_SCOPE_MISSING` / `HTTP 403`, `POSITIVE_CONTROL_MISSING`, or `UNKNOWN` / stale (`>24h`) sync checkpoint state. Surfacing `INCONCLUSIVE` avoids false `PASS`/`FAIL` claims. |

---

## Tech Stack

- **Platform Target:** Atlassian Forge Custom UI, Forge Resolvers, Forge SQL (`src/migrations/001_initial_schema.sql`)
- **Backend (`src/`):** TypeScript domain services, repository layer, redacting logger/audit repository, guarded demo seed service (`src/services/demo-seed.service.ts`)
- **Frontend (`frontend/`):** React 19, TypeScript, Vite, `@forge/bridge`, `lucide-react`, `@fontsource/manrope`, `@fontsource/dm-sans`
- **Verification:** Vitest, Testing Library (`@testing-library/react`, `@testing-library/jest-dom`), JSDOM, ESLint, Prettier, TypeScript `tsc --noEmit`

---

## Prerequisites & Organization-Admin Requirements

- **Local Development:** Node.js `^20.19.0 || ^22.12.0 || >=24.0.0` (see [`frontend/package.json`](frontend/package.json))
- **Live Atlassian Deployment (not yet run in this workspace):**
  - Authenticated Atlassian Forge CLI (`manifest.yml` to be initialized/verified during live setup)
  - Target Jira Cloud / Confluence Cloud sandbox site with Teamwork Graph search enabled
  - **Org-Admin / Site-Admin scope approval** for declared Forge search/app scopes
  - **Two separate real Atlassian accounts** in isolated browser profiles (zero impersonation)

---

## Local Development & Verification Commands

Install dependencies and run full static analysis, build, and automated test suites:

```bash
npm ci
npm --prefix frontend ci

# Formatting, lint, root + frontend typecheck, and Vite production bundle
npm run format:check
npm run check

# Automated test suites (frontend UI + a11y + contract tests, and backend domain/security/QA tests)
npm --prefix frontend run test
npm test -- --reporter=dot
```

### Guarded Demo Seed Payload Validation

To validate non-production demo seed configuration JSON before seeding (example placeholders in [`.demo-seed.example.json`](.demo-seed.example.json) intentionally fail validation; never seed production):

```bash
node scripts/validate-demo-seed.mjs --file .demo-seed.local.json
```

---

## Forge Deployment, Judge Access & Demo Links

Detailed step-by-step guides live in [`docs/`](docs/):

- **Judge Installation & Setup Guide:** [`docs/judge-installation.md`](docs/judge-installation.md) — Public install link: `<PENDING_EXTERNAL_SHARING_LINK>`
- **Demo Runbook (< 5 min walkthrough + smoke table + fallbacks):** [`docs/demo-runbook.md`](docs/demo-runbook.md) — Public video link: `<PENDING_RECORDING_URL>`
- **Security & Data Handling Policy:** [`docs/security-and-data-handling.md`](docs/security-and-data-handling.md)

_(Live Forge app creation, `manifest.yml` provisioning, Teamwork Graph live POC, staging/production Forge SQL deployment, external sharing generation, and demo video recording remain `[!]` blocked offline awaiting live Forge CLI & sandbox tenant credentials.)_

---

## Security & Data Handling Summary

- **Strict `asUser()` Isolation:** Every test execution checks the signed-in caller identity; Account A cannot trigger, query, or mutate Account B's execution state.
- **No Sensitive Content Storage:** Canaries must be non-sensitive synthetic markers. Document bodies and raw search snippets are never persisted, and `externalObjectId` plus nested sensitive keys are recursively redacted in `AuditRepository` (`src/repositories/audit.repository.ts`) and structured logs (`src/shared/logger.ts`).
- **Formula-Safe Exports:** Regression CSV exports (`frontend/src/shared/csvExport.ts`) neutralize spreadsheet formula prefixes and export metadata only.
- **Production Seed Lockout:** `DemoSeedService` / `assertDemoSeedEnvironmentAllowed` blocks demo seeding in production and never inserts synthetic run outcomes or regression history.

---

## Explicit Scope & Limitations

- ContextFence tests **Teamwork Graph / Atlassian search discovery boundaries** under each participant's real Forge `asUser()` identity; it does **not** directly invoke private Rovo Chat sessions or inspect chat transcripts.
- ContextFence does **not** impersonate users or circumvent Atlassian Jira, Confluence, or Org-Admin permission controls.
- **License & Rights:** Proprietary all-rights-reserved notice in [`LICENSE`](LICENSE) (`Copyright (c) 2026 ContextFence Team`), with third-party dependencies governed by their respective licenses (`MIT`, `ISC`, `Apache-2.0`, `OFL-1.1` fonts, and Atlassian Developer Terms for `@forge/*`).
