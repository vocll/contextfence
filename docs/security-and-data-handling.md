# Security and Data Handling Policy

## 1. Data Minimization Principles

- **No document content stored:** Forge SQL stores only canary identifiers (`provider`, `external_object_id`, display `label`, optional `source_url`) and test outcome metadata (`PASS` / `FAIL` / `INCONCLUSIVE`, `reason_code`, timestamps). Document bodies and full Teamwork Graph payloads are never persisted.
- **No credentials or tokens stored:** Forge SQL never stores Atlassian API tokens, OAuth tokens, passwords, or secrets.
- **Minimal redacted audit trail:** `audit_event.redacted_payload` stores only redacted structural identifiers and change types—never PII beyond Atlassian account IDs already scoped to the campaign, and never raw errors or stack traces to the browser.

## 2. Identity & Authorization Guarantees

- **Trusted Forge context only:** Backend resolvers derive `accountId`, `tenantId`, and `environmentId` exclusively from Forge invocation context.
- **Zero impersonation:** ContextFence never accepts a client-supplied `accountId` or impersonation target. Every Teamwork Graph query runs under `api.asUser()` for the currently authenticated caller.
- **Tenant isolation:** Every Forge SQL query filters explicitly by `tenant_id`, and all cross-entity references (`planId`, `participantId`, `canaryId`, `cycleId`, `runId`) are validated within tenant scope.

## 3. Honest Freshness & Error Handling

- Manually entered sync checkpoints are stored and rendered explicitly as `ADMIN_ATTESTED` with actor account ID and timestamp—never misrepresented as `SYSTEM_VERIFIED`.
- GraphQL errors, timeouts, missing positive controls, unverified existence, and stale checkpoints resolve conservatively to `INCONCLUSIVE`, never false `PASS` or `FAIL`.

## 4. Production Secret & Seed Controls

- Development seed guards (`DEMO_SEED_ENABLED`, `DEMO_SEED_TENANT_ID`, `DEMO_SEED_ENVIRONMENT_ID`, `DEMO_SEED_ADMIN_ACCOUNT_ID`) must be disabled/unset in production.
- No server-side environment variables are bundled into `frontend/`.
