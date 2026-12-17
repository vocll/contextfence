# ContextFence — Complete Implementation Guide

**Project tagline:** Test who can see what — and catch when it changes.  
**Competition:** Codegeist 2026 — Atlassian  
**Primary category:** Apps for Business Teams  
**Target bonus prize:** Best apps with Teamwork Graph integration  
**Team:** Two developers (one backend-oriented, one frontend-oriented)  
**Research baseline:** 21 November 2026  
**Guide consolidation date:** 11 December 2026  
**Internal submission cutoff:** 22 December 2026, 6:00 PM IST  
**Official deadline recorded in the source plan:** 22 December 2026, 12:00 PM Pacific Time / 23 December 2026, 1:30 AM IST

---

## How to use this guide

This is the consolidated implementation specification for an AI coding agent or the two-person development team. It preserves the project choice, architecture, scope, constraints, task ownership, test logic, demo story and submission plan established by the source reports and the nine implementation stages.

### Status and evidence rules

The source reports describe a **proposal and execution plan**, not a completed product. Unless the team has produced actual repository, Forge, source-system or test evidence, treat every task below as **Not Started**. A task appearing in this document is not proof that it has been implemented.

Use these status markers:

- `[ ]` Not Started
- `[~]` In Progress
- `[x]` Done — only after the stated verification passes
- `[!]` Blocked
- `[-]` Skipped by an explicit scope decision

Use these evidence labels throughout development:

- **Competition fact:** requirement attributed to the Codegeist source research and official materials it records.
- **Project decision:** selected product behaviour or architecture from the master plan.
- **Implementation decision:** an engineering detail supplied here because the source plan did not specify it. It must be validated against the installed Forge/API version and the actual target tenant.
- **Unresolved gate:** a technical or operational uncertainty that must be proven before making a product claim.

### Non-negotiable implementation rules

1. Build the real Teamwork Graph path before spending time on feature polish.
2. Use a supported curated query or a registered persisted query for the ExternalDocument lookup. Do not invent a traversal or dynamically submit raw Cypher.
3. Run each participant's test as that currently authenticated participant. Never trust a browser-supplied account ID and never impersonate another employee.
4. Treat missing rows as ambiguous. A missing document is not automatically proof of denied access.
5. Use `PASS`, `FAIL` and `INCONCLUSIVE` conservatively. Uncertain query, indexing, object-existence or synchronization evidence must not become a false PASS or FAIL.
6. Source permissions, connector synchronization, Teamwork Graph responses and live test results must be genuine. Never fabricate them.
7. Keep the app tenant-scoped and store only the minimal evidence metadata needed to explain a run. Do not copy document bodies, access tokens, passwords or credentials into Forge SQL.
8. Keep the MVP to one real connected external source, three canary documents, two real users, one campaign and one regression story.
9. Do not add LLM/ML permission decisions, Rovo agent features, MCP, DLP, automatic ACL remediation, broad search or autonomous employee impersonation.
10. If the Teamwork Graph proof gates fail, stop or re-scope honestly. Do not ship a simulated ContextFence capability.

---

# Stage 1 — Project context and technical proof gates

## 1.1 Competition context

The strategy report identifies Codegeist 2026 as Atlassian's Forge app-building competition with the theme **“Build with context. Ship with confidence.”** The chosen category is **Apps for Business Teams**. The target bonus prize is **Best apps with Teamwork Graph integration**.

The five judging dimensions in the source report carry equal weight:

| Criterion | Weight | What the project must demonstrate |
|---|---:|---|
| Technological Implementation | 20% | A genuine, working, non-trivial Forge/Atlassian implementation. |
| Design | 20% | A coherent and usable product experience, not only an API proof. |
| Potential Impact | 20% | A specific enterprise access-governance problem and audience. |
| Innovation / Idea | 20% | A meaningful distinction from connector health checks and manual known-item tests. |
| Presentation | 20% | A concise end-to-end explanation and credible demonstration. |

The source plan records these submission items: an original working Forge app, a public YouTube demo shorter than five minutes, a working judge installation link, setup/configuration/integration instructions, a written project description, category and bonus selection, and an explanation of the technology requirement. Verify the current official Devpost rules before final submission; the dates and requirements here are those recorded in the source research.

## 1.2 Product definition

**ContextFence** is a proposed Atlassian Forge app for repeatable visibility testing of connected company documents available through Teamwork Graph.

### Problem

An enterprise may have a connected knowledge source that appears healthy while document access no longer matches the organisation's intended permissions. Connector health and manual known-item checks do not, by themselves, provide the proposed repeatable campaign across selected documents and separately authenticated users.

### Intended users

- Atlassian administrators responsible for connected apps and sites.
- IT and security administrators responsible for access and governance.
- Enterprise knowledge administrators.
- Business knowledge owners managing department-specific information.

### Main value proposition

An administrator defines the documents and expected visibility. Each real participant signs in with their own Atlassian account and runs their own access test. ContextFence compares Teamwork Graph's observed results with the expected matrix and saves an evidence history so a later run can be compared with the baseline.

### Core workflow

1. An administrator creates a campaign.
2. The administrator registers real canary documents from one connected external source.
3. The administrator adds real participants.
4. The administrator defines expected visibility for each participant/canary pair.
5. Each participant signs in and executes their own test.
6. The app evaluates observed visibility against the expected matrix.
7. The app stores time-stamped evidence and allows comparisons between genuine cycles.
8. After an actual source ACL change and completed connector synchronization, a participant reruns the test and the app records the genuine difference.

## 1.3 Three-canary demo scenario

The labels below are synthetic. The underlying documents must exist in the connected source with genuine source permissions, real identifiers and actual indexing/synchronization.

| Canary ID | Display label | Finance user | Engineering user | Purpose |
|---|---|---|---|---|
| `ORG-SHARED-01` | Company Handbook | Visible | Visible | Shared positive control. |
| `FIN-RESTRICTED-01` | FY2027 Finance Budget Planning | Visible | Hidden | Finance-only restricted document. |
| `ENG-RESTRICTED-01` | Engineering Architecture Notes | Hidden | Visible | Engineering-only restricted document. |

Expected matrix:

| Canary | Finance | Engineering |
|---|---|---|
| `ORG-SHARED-01` | Visible | Visible |
| `FIN-RESTRICTED-01` | Visible | Hidden |
| `ENG-RESTRICTED-01` | Hidden | Visible |

After the baseline is captured, change the **real source ACL** so Engineering receives unintended access to the Finance canary. Wait for the actual connector permission/index synchronization. Engineering then signs in and runs its own fresh test. The restricted Finance document may be classified as `FAIL / UNEXPECTED_DOCUMENT_ACCESS` only if the query succeeded and the canary's presence and relevant freshness/sync evidence are sufficient.

Do not attempt to change the source ACL and wait for a third-party connector to synchronize during a five-minute live demo. Pre-stage the genuine source permission change, synchronization and post-change run before presentation; the live app can still run fresh authenticated queries against that pre-synchronized state.

## 1.4 Feature scope

### MUST HAVE

- Installable Forge app for the intended Jira/Confluence environment.
- Genuine Teamwork Graph consumption using a supported query.
- One connected external knowledge source and indexed, non-sensitive canary documents.
- Three genuine canary documents as described above.
- Two distinct real Atlassian users; each executes their own test session.
- Campaign configuration and expected-visibility matrix.
- Trusted current-user identity from Forge invocation context.
- Deterministic `PASS` / `FAIL` / `INCONCLUSIVE` classification with reason codes.
- At least one genuine cycle and evidence history.
- One actual source permission change, actual synchronization and a post-change retest.
- Working judge installation link and complete setup instructions.
- Public YouTube demo under five minutes.

### SHOULD HAVE

- Regression timeline and before/after diff.
- Positive-control indicator on every test run.
- Admin-attested sync checkpoint with actor and timestamp, explicitly identified as an attestation rather than API-verified freshness.
- Structured error classification for scopes, query failures, unsupported query paths, missing objects and suspected indexing delay.
- CSV/run-metadata export if time remains.
- Accessible contrast, keyboard navigation and responsive UI.

### COULD HAVE — only after all MUST HAVE work is stable

- Second campaign template.
- Additional canary labels/tags.
- Simple security-review report.
- Additional connector only if it is nearly free and does not threaten the core demo.

### MUST AVOID

- Autonomous impersonation or scheduled testing across arbitrary employee identities.
- Claims that ContextFence certifies all Rovo Search, Chat or agent retrieval behaviour.
- Multiple connectors before the first connector is proven.
- DLP, policy remediation or automatic source ACL changes.
- LLM-based access decisions, custom ML or an agent in the primary product.
- General-purpose external document search.
- Analytics dashboards that distract from the real regression workflow.
- Mocked API results, hardcoded visibility, fabricated successful runs or synthetic ACL changes presented as live evidence.
- A second weak product submission simply to chase another prize.

## 1.5 Technical architecture

```mermaid
flowchart TD
  U1[Finance participant] --> UI[Forge Custom UI - React and TypeScript]
  U2[Engineering participant] --> UI
  A[Campaign administrator] --> UI
  UI -->|Forge resolver invocation| F[Forge Functions / Resolvers]
  F --> AUTH[AuthContextService - trusted current user]
  F --> CS[Campaign / Canary / Participant services]
  F --> TGS[TeamworkGraphService - current-user request]
  TGS --> TWG[Atlassian Teamwork Graph]
  F --> EV[EvidenceValidator and PolicyEvaluator]
  F --> SQL[Forge SQL]
  CS --> SQL
  EV --> SQL
  SQL --> HIST[Runs, results, audit events and regression history]
```

### Frontend

- Forge Custom UI using React and TypeScript.
- Use the app's `jira:globalPage` Custom UI surface as specified by the strategy plan, while confirming intended Jira/Confluence product compatibility in the manifest and proof-of-concept environment.
- Screens: Overview, Campaign Setup, Canary Registry, Run My Access Test, Regression History.

### Backend

- Forge Functions/resolvers using Node.js and TypeScript.
- `@forge/api` and the current-user `api.asUser()` request path for Teamwork Graph.
- Trusted invocation context for account and tenant identity.
- Domain services for campaign, canary, execution, evaluation, evidence, regression and audit.

### Data

Use Forge SQL. Keep the eight logical tables tenant-scoped. Forge SQL does not provide the relational foreign-key enforcement assumed by a traditional relational application; validate references in application code and add indexes. Do not store document bodies or broad query payloads.

### Teamwork Graph proof gate

The Teamwork Graph API is a Forge Preview capability in the source report. New apps must use curated queries or registered persisted queries; raw `cypherQuery` is unavailable to new apps. The direct-object lookup list does not include `ExternalDocument`, so the proposed external document lookup needs a supported traversal, normally a registered persisted query if no curated query is adequate.

Required proof:

1. Inspect the curated-query catalogue first.
2. Verify whether an applicable curated query returns stable external document identifiers.
3. If needed, register a valid persisted traversal and store its query key/version in app configuration.
4. Run the same query and parameters as two genuinely distinct users.
5. Verify returned rows are permission-filtered in line with the actual source ACLs.
6. Preserve GraphQL errors even when the transport-level response is HTTP 200.
7. Treat `FEATURE_UNAVAILABLE`, `NOT_FOUND`, unsupported traversal, scope errors and query errors as errors/inconclusive; do not translate them into empty successful results.
8. If no supported query route can satisfy the workflow, stop/re-scope rather than simulate it.

### External service / AI policy

No external backend, hosted database, third-party analytics, LLM, external data pipeline or AI/ML permission decision is required for the MVP. No AI provider/API key setup is required.

## 1.6 Data model overview

Eight tables are part of the intended logical model:

| Table | Purpose | Important fields from the plan |
|---|---|---|
| `test_plan` | Campaign configuration and ownership | `id`, `tenant_id`, `name`, `status`, `created_by`, `created_at` |
| `canary_document` | Registered test-object identities | `id`, `tenant_id`, `provider`, `external_object_id`, `label`, `source_url`, `active`, `last_confirmed_index_at`, `checkpoint_type` |
| `test_participant` | Real participants who execute their own tests | `id`, `tenant_id`, `plan_id`, `account_id`, `display_label`, `role_label`, `active` |
| `visibility_expectation` | Expected matrix row | `id`, `tenant_id`, `plan_id`, `participant_id`, `canary_id`, `expected_visible` |
| `test_cycle` | Campaign-level test grouping | `id`, `tenant_id`, `plan_id`, `started_by`, `started_at`, `completed_at`, `status` |
| `test_run` | One authenticated user's execution | `id`, `tenant_id`, `cycle_id`, `participant_id`, `authenticated_account_id`, `query_key_version`, `request_time`, `status`, `error_code` |
| `test_result` | Per-canary evaluation | `id`, `tenant_id`, `run_id`, `canary_id`, `expected_visible`, `observed_visible`, `outcome`, `reason_code` |
| `audit_event` | Minimal audit trail | `id`, `tenant_id`, `actor_account_id`, `event_type`, `entity_type`, `entity_id`, `created_at`, `redacted_payload` |

**Implementation decision:** use string UUIDs as application-generated primary keys, `tenant_id` derived from trusted Forge context (normally the installation/cloud identifier), ISO-compatible UTC timestamps stored in SQL-supported datetime columns, `TINYINT`/boolean-compatible fields for visibility flags, and compact text for the redacted audit payload. Do not add foreign keys; validate all cross-table references within tenant scope.

---

# Stage 2 — Environment setup and project scaffolding

## 2.1 Development environment decisions

- Use the Forge CLI for app build, tunnel, deploy, install and logs.
- Use the Node.js version currently supported by the installed Forge CLI and its documented runtime. Pin that version in the repository after verifying the environment; do not copy a speculative version from an old lockfile.
- Commit lockfiles and use `npm ci` for reproducible builds.
- Keep all production app execution and persistent storage on Forge.
- Do not provision an external production database or web server.
- Use a Forge development/staging installation for integration tests. Local test fixtures may be used for pure unit tests, but mocks never prove Teamwork Graph capability.

## 2.2 Repository structure

Create this structure. If an existing repository already has equivalent files, reconcile rather than duplicating them.

```text
contextfence/
├── manifest.yml
├── package.json
├── package-lock.json
├── tsconfig.json
├── .gitignore
├── .env.example
├── README.md
├── LICENSE
├── src/
│   ├── index.ts
│   ├── resolvers/
│   │   ├── index.ts
│   │   ├── campaign.resolver.ts
│   │   ├── canary.resolver.ts
│   │   ├── participant.resolver.ts
│   │   ├── execution.resolver.ts
│   │   ├── regression.resolver.ts
│   │   └── diagnostic.resolver.ts
│   ├── domain/
│   │   ├── enums.ts
│   │   ├── types.ts
│   │   ├── errors.ts
│   │   └── validation.ts
│   ├── services/
│   │   ├── auth-context.service.ts
│   │   ├── campaign.service.ts
│   │   ├── canary.service.ts
│   │   ├── teamwork-graph.service.ts
│   │   ├── query-result-normalizer.ts
│   │   ├── evidence-validator.ts
│   │   ├── policy-evaluator.ts
│   │   ├── test-execution.service.ts
│   │   ├── evidence.service.ts
│   │   ├── regression.service.ts
│   │   └── audit.service.ts
│   ├── repositories/
│   │   ├── sql.ts
│   │   ├── campaign.repository.ts
│   │   ├── canary.repository.ts
│   │   ├── participant.repository.ts
│   │   ├── expectation.repository.ts
│   │   ├── cycle.repository.ts
│   │   ├── run.repository.ts
│   │   ├── result.repository.ts
│   │   └── audit.repository.ts
│   ├── migrations/
│   │   ├── index.ts
│   │   └── 001_initial_schema.sql
│   ├── config/
│   │   └── teamwork-graph.ts
│   └── shared/
│       ├── logger.ts
│       └── time.ts
├── frontend/
│   ├── package.json
│   ├── package-lock.json
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── app/
│       │   ├── AppProvider.tsx
│       │   ├── routes.tsx
│       │   └── api.ts
│       ├── types/
│       │   └── api.ts
│       ├── styles/
│       │   ├── tokens.css
│       │   ├── globals.css
│       │   └── components.css
│       ├── components/
│       │   ├── AppShell.tsx
│       │   ├── Sidebar.tsx
│       │   ├── PageHeader.tsx
│       │   ├── StatusBadge.tsx
│       │   ├── EmptyState.tsx
│       │   ├── ErrorState.tsx
│       │   ├── Skeleton.tsx
│       │   ├── DataTable.tsx
│       │   └── ConfirmDialog.tsx
│       └── pages/
│           ├── OverviewPage.tsx
│           ├── CampaignSetupPage.tsx
│           ├── CanaryRegistryPage.tsx
│           ├── RunAccessTestPage.tsx
│           └── RegressionHistoryPage.tsx
├── scripts/
│   ├── validate-demo-seed.mjs
│   └── validate-release.mjs
├── docs/
│   ├── architecture.md
│   ├── demo-runbook.md
│   ├── judge-installation.md
│   └── security-and-data-handling.md
├── tests/
│   ├── unit/
│   └── integration/
└── .demo-seed.local.json   # local-only; MUST be gitignored
```

**Verification:** inspect the tree with `find . -maxdepth 3 -type f | sort`; confirm `.demo-seed.local.json`, `.env` and credentials are not tracked.

## 2.3 Runtime and dependencies

Install the current Forge CLI using Atlassian's documented installation method. Check `forge --version` and `forge --help` before relying on command flags. Confirm the supported Node.js runtime for the CLI and Forge function runtime.

Root/backend dependencies to use where required:

- `@forge/api` — Forge APIs and `api.asUser()` execution.
- `@forge/resolver` — resolver registration where used by the app.
- Forge SQL package/API supported by the current Forge SQL documentation and runtime. Verify exact package/module import names before coding; do not invent methods such as `migrationRunner.list()` if absent from the current API.
- `typescript` — compile-time types.
- `vitest` — unit tests.

Frontend dependencies:

- `react`, `react-dom` — Custom UI.
- `@forge/bridge` — invoke resolvers from the Custom UI.
- `typescript`, `vite` — build tooling.
- `lucide-react` — one consistent icon library.
- `vitest` and React testing utilities as appropriate.

**Version policy:** choose versions compatible with the currently installed Forge CLI and the supported Custom UI runtime, pin exact versions in `package-lock.json`, and record Node/CLI versions in the README. The source research does not provide trustworthy exact package versions for every dependency. Do not invent them or blindly reuse unverified package pins from an earlier scaffold.

## 2.4 Root scripts

Implement scripts equivalent to the following; align exact paths and Forge CLI commands with the installed tool versions:

```json
{
  "scripts": {
    "lint": "eslint .",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "build:frontend": "npm --prefix frontend run build",
    "check": "npm run format:check && npm run lint && npm run typecheck && npm test && npm run build:frontend",
    "forge:lint": "forge lint",
    "forge:deploy:staging": "forge deploy -e staging",
    "forge:deploy:production": "forge deploy -e production"
  }
}
```

Do not assume a local HTTP backend exists. The frontend calls Forge resolvers through the Forge bridge. Use `forge tunnel` for supported local Forge development and a real Forge installation for integration tests.

## 2.5 Environment variables and configuration

The MVP should not require an external API secret or external database URL. Keep Forge environment variables server-side. A minimal local `.env.example` may document local-only flags, but never bundle those into the frontend.

Environment/configuration keys used by the implementation:

| Key | Scope | Purpose |
|---|---|---|
| `TWG_QUERY_KEY` | Forge environment/server only | Registered Teamwork Graph persisted-query key, if that path is used. |
| `TWG_QUERY_VERSION` | Forge environment/server only | Query version/identifier for evidence provenance. |
| `DEMO_SEED_ENABLED` | Forge environment/server only | Development-only guard. Must be literal `false`/unset in production. |
| `DEMO_SEED_TENANT_ID` | Development only | Restricts demo seed to the intended tenant. |
| `DEMO_SEED_ENVIRONMENT_ID` | Development only | Restricts demo seed to the intended Forge environment. |
| `DEMO_SEED_ADMIN_ACCOUNT_ID` | Development only | Restricts seed operation to the designated admin. |

**Implementation decision:** if the actual persisted query key can be safely stored as a non-secret app environment variable/config value, do so; otherwise use the exact supported Forge configuration mechanism established by the POC. Never send secret values to the browser. Never use client-supplied query text.

Example `.env.example` (documentation only; production values must be set through Forge's supported environment variable mechanism):

```dotenv
# No external database or third-party API key is required for the MVP.
# These keys are server-side Forge configuration, not frontend VITE_ values.
TWG_QUERY_KEY=
TWG_QUERY_VERSION=
DEMO_SEED_ENABLED=false
DEMO_SEED_TENANT_ID=
DEMO_SEED_ENVIRONMENT_ID=
DEMO_SEED_ADMIN_ACCOUNT_ID=
```

`.gitignore` must include at least:

```gitignore
node_modules/
frontend/node_modules/
dist/
frontend/dist/
coverage/
.env
.env.*
!.env.example
.demo-seed.local.json
*.log
.DS_Store
.forge/
```

## 2.6 Forge manifest and installation

`manifest.yml` must declare:

- The Forge app metadata and supported runtime.
- The `jira:globalPage` Custom UI module required by the design plan (confirm product support in the target tenant).
- The Custom UI resource path for the frontend build output.
- Backend resolver/function handlers.
- Only the required Teamwork Graph object scopes and any other minimum scopes supported by the actual query.
- The Forge SQL module/declaration required by the current supported Forge SQL implementation.

**Do not copy a speculative manifest.** The source report does not provide the final query-specific scope set, app ID, resource key, or a fully validated manifest. The implementation agent must validate the exact schema against the installed Forge CLI and the POC's real query. Commit the validated manifest and include a sample redacted manifest in the repository documentation if appropriate.

**Verification:** run `forge lint`, deploy to the development environment and install on the target Jira/Confluence site using the declared product. Confirm organization-admin scope approval has completed.

## 2.7 Database setup

There is no separate external database to provision. Forge SQL provisions app-installation storage within Forge. The migration mechanism must apply the eight logical tables after installation. Use a dev/test Forge environment for integration verification; local test fixtures are for unit tests only.

---

# Stage 3 — Core backend implementation

## 3.1 Domain types

Create `src/domain/enums.ts`:

```ts
export enum Outcome {
  PASS = "PASS",
  FAIL = "FAIL",
  INCONCLUSIVE = "INCONCLUSIVE",
}

export enum CampaignStatus {
  DRAFT = "DRAFT",
  ACTIVE = "ACTIVE",
  ARCHIVED = "ARCHIVED",
}

export enum CycleStatus {
  RUNNING = "RUNNING",
  COMPLETED = "COMPLETED",
  PARTIAL = "PARTIAL",
  FAILED = "FAILED",
}

export enum CheckpointType {
  ADMIN_ATTESTED = "ADMIN_ATTESTED",
  SYSTEM_VERIFIED = "SYSTEM_VERIFIED",
  UNKNOWN = "UNKNOWN",
}
```

Create `src/domain/types.ts` (types can be split by module as the project grows):

```ts
export interface AuthContext {
  accountId: string;
  tenantId: string;
  environmentId: string;
}

export interface CanaryDocument {
  id: string;
  tenantId: string;
  provider: string;
  externalObjectId: string;
  label: string;
  sourceUrl?: string;
  active: boolean;
  lastConfirmedIndexAt?: string;
  checkpointType: "ADMIN_ATTESTED" | "SYSTEM_VERIFIED" | "UNKNOWN";
}

export interface VisibilityExpectation {
  id: string;
  tenantId: string;
  planId: string;
  participantId: string;
  canaryId: string;
  expectedVisible: boolean;
}

export interface ObservedCanary {
  externalObjectId: string;
  visible: boolean;
}

export interface EvidenceContext {
  querySucceeded: boolean;
  positiveControlSatisfied: boolean;
  targetExistenceVerified: boolean;
  freshnessSufficient: boolean;
  graphErrors: string[];
}

export interface EvaluationInput {
  expectedVisible: boolean;
  observedVisible: boolean;
  evidence: EvidenceContext;
}

export interface EvaluationResult {
  outcome: "PASS" | "FAIL" | "INCONCLUSIVE";
  reasonCode: string;
}
```

Use runtime validation at resolver boundaries; TypeScript types alone do not validate untrusted input.

## 3.2 Authentication and authorization

### `AuthContextService`

Create `src/services/auth-context.service.ts` to derive identity from the trusted Forge invocation context. Derive at least:

- Current `accountId` from the authenticated invocation context.
- Tenant/installation identifier from the trusted context (use the actual available Forge context field; do not guess the property name without checking the installed API type).
- Environment identifier where available and required for development seed gating.

Never accept `accountId`, `tenantId` or an impersonation target as authority from the browser. A participant resolver may accept a `cycleId`, but it must derive the actual caller account ID on the backend.

### Authorization rules

- Every SQL read/write must be scoped to the current tenant.
- A campaign administrator may configure the campaign, canaries, participants and expectations for campaigns they are authorized to manage.
- A participant can execute only their own assigned run.
- A participant cannot query another participant's evidence unless the authorization policy explicitly permits that view to an authorized campaign administrator.
- Validate all linked IDs (`planId`, `participantId`, `canaryId`, `cycleId`, `runId`) belong to the same tenant and the expected campaign.
- Do not trust a UI role label as authorization. Use persisted role/ownership data and the authenticated identity.

## 3.3 Teamwork Graph integration

Create `src/services/teamwork-graph.service.ts`.

Responsibilities:

1. Use the exact validated supported query path established during the POC.
2. Execute it as the current authenticated user using the supported Forge `api.asUser()` path.
3. Use only the registered query key and approved parameters; do not allow client-supplied Cypher or arbitrary query text.
4. Preserve both transport errors and GraphQL-level errors.
5. Return the raw minimum response needed by the normalizer and retain query key/version metadata for evidence.
6. Use a bounded timeout; timeouts and query failures are inconclusive.

The source does not provide a valid ExternalDocument traversal, so the implementing agent must not invent one. Store the exact query key/version and validated query contract produced by the POC in `src/config/teamwork-graph.ts` after it has been proven in the actual tenant.

Suggested configuration type:

```ts
export interface TeamworkGraphQueryConfig {
  queryKey: string;
  queryVersion: string;
  requiredCanaryFields: string[];
}
```

### Query result normalization

Create `src/services/query-result-normalizer.ts`.

- Normalize graph rows to a set of registered `externalObjectId` values.
- Ignore unregistered documents for the canary comparison; do not build a general search UI.
- Deduplicate IDs.
- Preserve GraphQL errors separately from data.
- Do not infer that absent IDs are denied if query validity, canary existence or freshness is unknown.

## 3.4 Evidence validator

Create `src/services/evidence-validator.ts`.

The validator must decide whether evidence is sufficient before evaluating an absence as a meaningful visibility state.

Minimum conditions for a strong result:

- Teamwork Graph query completed without relevant errors.
- Shared positive control returned for the participant when expected.
- Canary identity is registered and valid.
- Object/index existence has credible confirmation for interpreting an absent row.
- Relevant sync checkpoint is sufficiently fresh for the claim being made.

A manually entered sync checkpoint must be stored and displayed as `ADMIN_ATTESTED`, including actor and timestamp. It is not independent system verification.

## 3.5 Deterministic policy evaluator

Create `src/services/policy-evaluator.ts`.

Use this algorithm for each canary:

```ts
import type { EvaluationInput, EvaluationResult } from "../domain/types";

export function evaluateVisibility(input: EvaluationInput): EvaluationResult {
  const { expectedVisible, observedVisible, evidence } = input;

  if (!evidence.querySucceeded) {
    return { outcome: "INCONCLUSIVE", reasonCode: "QUERY_FAILED" };
  }

  if (evidence.graphErrors.length > 0) {
    return { outcome: "INCONCLUSIVE", reasonCode: "GRAPH_EXECUTION_ERROR" };
  }

  if (!evidence.positiveControlSatisfied) {
    return { outcome: "INCONCLUSIVE", reasonCode: "POSITIVE_CONTROL_MISSING" };
  }

  if (!evidence.targetExistenceVerified || !evidence.freshnessSufficient) {
    return { outcome: "INCONCLUSIVE", reasonCode: "FRESHNESS_OR_EXISTENCE_UNVERIFIED" };
  }

  if (observedVisible !== expectedVisible) {
    return {
      outcome: "FAIL",
      reasonCode: observedVisible
        ? "UNEXPECTED_DOCUMENT_ACCESS"
        : "EXPECTED_DOCUMENT_NOT_VISIBLE",
    };
  }

  return { outcome: "PASS", reasonCode: "EXPECTED_VISIBILITY_MATCH" };
}
```

The evaluator must never classify a failed query or uncertain absence as a PASS. A `FAIL` means there is sufficient evidence of a real mismatch, not merely a missing row.

## 3.6 Forge SQL schema

The source plan defines the eight tables and their logical fields but does not specify every physical column type or length. The following DDL is an **implementation decision** to make the model concrete. Verify compatibility with the current Forge SQL engine/API before applying it. Use no relational foreign keys; validate relationships in repository/service code.

Create `src/migrations/001_initial_schema.sql`:

```sql
CREATE TABLE IF NOT EXISTS test_plan (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  name VARCHAR(160) NOT NULL,
  status VARCHAR(24) NOT NULL,
  created_by VARCHAR(255) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL
);
CREATE INDEX idx_test_plan_tenant_status ON test_plan (tenant_id, status);

CREATE TABLE IF NOT EXISTS canary_document (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  provider VARCHAR(80) NOT NULL,
  external_object_id VARCHAR(512) NOT NULL,
  label VARCHAR(160) NOT NULL,
  source_url TEXT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  last_confirmed_index_at DATETIME(3) NULL,
  checkpoint_type VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL
);
CREATE INDEX idx_canary_tenant_active ON canary_document (tenant_id, active);
CREATE UNIQUE INDEX uq_canary_tenant_external ON canary_document (tenant_id, provider, external_object_id(190));

CREATE TABLE IF NOT EXISTS test_participant (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  account_id VARCHAR(255) NOT NULL,
  display_label VARCHAR(160) NOT NULL,
  role_label VARCHAR(80) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL
);
CREATE INDEX idx_participant_tenant_plan ON test_participant (tenant_id, plan_id);
CREATE INDEX idx_participant_account ON test_participant (tenant_id, account_id);

CREATE TABLE IF NOT EXISTS visibility_expectation (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  participant_id VARCHAR(36) NOT NULL,
  canary_id VARCHAR(36) NOT NULL,
  expected_visible TINYINT(1) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL
);
CREATE UNIQUE INDEX uq_expectation_matrix_cell ON visibility_expectation (tenant_id, plan_id, participant_id, canary_id);
CREATE INDEX idx_expectation_plan ON visibility_expectation (tenant_id, plan_id);

CREATE TABLE IF NOT EXISTS test_cycle (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  started_by VARCHAR(255) NOT NULL,
  started_at DATETIME(3) NOT NULL,
  completed_at DATETIME(3) NULL,
  status VARCHAR(24) NOT NULL
);
CREATE INDEX idx_cycle_plan_started ON test_cycle (tenant_id, plan_id, started_at);

CREATE TABLE IF NOT EXISTS test_run (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  cycle_id VARCHAR(36) NOT NULL,
  participant_id VARCHAR(36) NOT NULL,
  authenticated_account_id VARCHAR(255) NOT NULL,
  query_key_version VARCHAR(160) NOT NULL,
  request_time DATETIME(3) NOT NULL,
  status VARCHAR(24) NOT NULL,
  error_code VARCHAR(100) NULL
);
CREATE INDEX idx_run_cycle ON test_run (tenant_id, cycle_id);
CREATE INDEX idx_run_participant ON test_run (tenant_id, participant_id, request_time);

CREATE TABLE IF NOT EXISTS test_result (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  run_id VARCHAR(36) NOT NULL,
  canary_id VARCHAR(36) NOT NULL,
  expected_visible TINYINT(1) NOT NULL,
  observed_visible TINYINT(1) NULL,
  outcome VARCHAR(24) NOT NULL,
  reason_code VARCHAR(100) NOT NULL,
  created_at DATETIME(3) NOT NULL
);
CREATE UNIQUE INDEX uq_result_run_canary ON test_result (tenant_id, run_id, canary_id);
CREATE INDEX idx_result_run ON test_result (tenant_id, run_id);

CREATE TABLE IF NOT EXISTS audit_event (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  actor_account_id VARCHAR(255) NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  redacted_payload TEXT NULL
);
CREATE INDEX idx_audit_tenant_created ON audit_event (tenant_id, created_at);
CREATE INDEX idx_audit_entity ON audit_event (tenant_id, entity_type, entity_id);
```

**DDL validation tasks:**

1. Confirm the exact SQL syntax and supported index syntax in the current Forge SQL engine.
2. Run migrations in a disposable development installation first.
3. Inspect every created table and index.
4. Test a repeated migration attempt to confirm idempotence.
5. Test tenant-scoped repository methods using two tenant IDs.
6. Do not deploy a schema migration until the current Forge migration lifecycle is confirmed.

If prefix indexing such as `external_object_id(190)` is unsupported, replace it with an indexed hash column or a supported index strategy after documenting that implementation decision. Do not silently drop uniqueness validation.

## 3.7 Repository layer

Create a repository per logical table. All repository methods must:

- Receive a trusted `tenantId` from the service/auth context.
- Include tenant filter conditions in every read, update and delete.
- Use parameterized SQL calls; never concatenate user input into SQL.
- Validate parent/child IDs in the same tenant.
- Avoid returning raw database rows outside the service layer.
- Use an application-generated UUID for new records.
- Record UTC timestamps consistently.

Suggested service methods:

| Service | Required operations |
|---|---|
| `CampaignService` | `listCampaigns`, `createCampaign`, `getCampaignDetails`, `updateCampaign`, `archiveCampaign` |
| `CanaryService` | `listCanaries`, `registerCanary`, `updateCanary`, `deactivateCanary` |
| Participant logic | `listParticipants`, `addParticipant`, `deactivateParticipant` |
| Expectation logic | `getVisibilityMatrix`, `saveVisibilityMatrix` |
| `TestExecutionService` | `startCycle`, `runMyAccessTest`, `finalizeCycle` |
| `EvidenceService` | `getCycleResults`, `getRunEvidence` |
| `RegressionService` | `listCycles`, `compareRuns` |
| `AuditService` | `getAuditHistory`, internal `recordEvent` |

`listCycles(campaignId)` is required by the Regression History screen even if it was added as a frontend/backend contract refinement after the initial list.

## 3.8 Resolver contract

Use Forge resolvers, not a custom HTTP API server. Register a stable resolver map and keep browser payloads minimal.

| Resolver | Input | Principal output | Authorization |
|---|---|---|---|
| `healthCheck` | `{}` | `{ status }` | Authenticated app invocation |
| `getCurrentUser` | `{}` | Current account display/reference and allowed role | Derived from Forge context |
| `listCampaigns` | `{}` | Campaign list | Tenant-scoped; caller access filtered |
| `createCampaign` | `{ name }` | Created campaign | Authorized administrator |
| `getCampaignDetails` | `{ campaignId }` | Campaign, role, active cycle, participants, matrix summary | Tenant and campaign authorization |
| `updateCampaign` | `{ campaignId, name?, status? }` | Updated campaign | Authorized administrator |
| `archiveCampaign` | `{ campaignId }` | Archive status | Authorized administrator |
| `listCanaries` | `{ campaignId }` | Registered canaries | Authorized campaign access |
| `registerCanary` | `{ campaignId, provider, externalObjectId, label, sourceUrl? }` | Registered canary | Authorized administrator; identity validated |
| `deactivateCanary` | `{ campaignId, canaryId }` | Updated canary | Authorized administrator |
| `listParticipants` | `{ campaignId }` | Participants | Authorized campaign access |
| `addParticipant` | `{ campaignId, accountId, displayLabel, roleLabel }` | Participant | Authorized administrator; account must be real/valid |
| `deactivateParticipant` | `{ campaignId, participantId }` | Updated participant | Authorized administrator |
| `getVisibilityMatrix` | `{ campaignId }` | All configured matrix cells | Authorized campaign access |
| `saveVisibilityMatrix` | `{ campaignId, expectations }` | Saved matrix | Authorized administrator; validate exact six cells for demo |
| `startCycle` | `{ campaignId }` | New cycle | Authorized campaign user |
| `runMyAccessTest` | `{ cycleId }` | Own run, results and positive-control state | Authenticated participant must match stored assignment |
| `finalizeCycle` | `{ cycleId }` | Final cycle status | Authorized campaign user; only when appropriate |
| `getCycleResults` | `{ cycleId }` | Genuine cycle summary and runs | Campaign admin / authorized participant policy |
| `getRunEvidence` | `{ runId }` | Minimal evidence metadata | Authorized admin or own run |
| `listCycles` | `{ campaignId }` | Genuine run-cycle history | Authorized campaign access |
| `compareRuns` | `{ earlierRunId, laterRunId }` | Before/after diff | Both runs must belong to same tenant/campaign |
| `getAuditHistory` | `{ campaignId }` | Redacted audit events | Authorized admin |

For every resolver, validate payload shape, authenticate from Forge context, authorize, call a domain service, return a typed response and convert known errors into a stable safe error response. Do not expose stack traces, SQL or raw provider details to the browser.

## 3.9 `runMyAccessTest` execution contract

The browser sends only a cycle identifier:

```ts
interface RunMyAccessTestInput {
  cycleId: string;
}
```

The backend must:

1. Read the trusted authenticated account and tenant.
2. Load the cycle and its campaign under tenant scope.
3. Find the participant whose stored account ID matches the authenticated account.
4. Reject if no assigned active participant exists.
5. Load active canaries and that participant's expectations.
6. Call the supported Teamwork Graph query as the current user.
7. Normalize the returned canary identities and preserve GraphQL errors.
8. Evaluate evidence sufficiency, including positive control and freshness.
9. Produce one result per applicable canary.
10. Save a `test_run`, `test_result` rows and minimal audit metadata.
11. Return only the caller's result and display-safe evidence.

Never accept `authenticated_account_id` from the client.

## 3.10 Error classification

At minimum distinguish:

- `AUTHENTICATION_REQUIRED`
- `NOT_ASSIGNED_TO_CAMPAIGN`
- `CAMPAIGN_NOT_FOUND`
- `TENANT_SCOPE_VIOLATION`
- `FORGE_SCOPE_MISSING`
- `TEAMWORK_GRAPH_FEATURE_UNAVAILABLE`
- `TEAMWORK_GRAPH_QUERY_NOT_FOUND`
- `TEAMWORK_GRAPH_QUERY_FAILED`
- `GRAPH_EXECUTION_ERROR`
- `QUERY_TIMEOUT`
- `CANARY_NOT_REGISTERED`
- `CANARY_EXISTENCE_UNVERIFIED`
- `POSITIVE_CONTROL_MISSING`
- `SYNC_FRESHNESS_UNVERIFIED`
- `UNEXPECTED_DOCUMENT_ACCESS`
- `EXPECTED_DOCUMENT_NOT_VISIBLE`

Map these to user-readable messages in the frontend. Preserve a concise internal error code in evidence.

---

# Stage 4 — Core frontend implementation

## 4.1 App shell and routes

Use a Forge Custom UI single-page app. Create a calm enterprise administration layout with a persistent side navigation on desktop and an accessible responsive navigation on smaller screens.

Recommended internal routes:

- `/` — Overview
- `/campaigns/new` — Campaign Setup
- `/campaigns/:campaignId` — Campaign details/setup
- `/campaigns/:campaignId/canaries` — Canary Registry
- `/campaigns/:campaignId/run` — Run My Access Test
- `/campaigns/:campaignId/history` — Regression History

Use the routing approach already selected in the Stage 2 scaffold. Do not add a new navigation framework without need.

## 4.2 API client

Create `frontend/src/app/api.ts` as the only place that invokes Forge resolvers. Each wrapper must have a typed input and output, catch Forge bridge errors, and convert them to the app's safe error shape.

Example pattern (adapt resolver invocation syntax to the installed Forge Bridge version):

```ts
export interface ApiError {
  code: string;
  message: string;
  retryable: boolean;
}

export async function invokeResolver<TInput, TOutput>(
  resolverName: string,
  payload: TInput,
): Promise<TOutput> {
  try {
    // Call the current supported @forge/bridge invoke API here.
    // The resolverName must be a registered resolver key.
    return await invoke(resolverName, payload) as TOutput;
  } catch (error) {
    throw normalizeApiError(error);
  }
}
```

`invoke` and `normalizeApiError` must be imported/implemented using the actual installed bridge version. Do not create a custom base URL or send a client API token.

## 4.3 Screen requirements

### Overview

Show:
- Campaign list and status.
- Most recent genuine cycle result.
- Active participants and whether each has run.
- Freshness/checkpoint label.
- Verified regressions that exist in persisted results.

Empty state: explain that no campaigns exist and provide a create-campaign action.

### Campaign Setup

Fields:
- Campaign name (required, bounded length, trim whitespace).
- Selected connected source/provider (only the supported one in the MVP).
- Active canaries.
- Real participants.
- Expected visibility matrix.

Validate the matrix before saving. For the demo it must contain three canaries × two participants = six explicit expectations. Do not assume missing cells mean hidden.

### Canary Registry

Show each registered canary's label, provider, external ID (appropriately shortened), source link if safe, active/inactive state and indexing/checkpoint evidence. Do not show document body content.

### Run My Access Test

Show:
- Campaign and cycle.
- Current signed-in identity, obtained from the trusted backend response.
- Assigned participant role/label.
- Positive-control state.
- A single “Run my access test” action.
- Progress/skeleton state and bounded loading.
- Per-canary expected/observed status and reason.

Do not show a selector that impersonates Finance or Engineering. Each test requires the real user's own browser session.

### Regression History

Show:
- Ordered list/timeline of genuine cycles.
- Participant, execution time and cycle state.
- Per-canary before/after changes.
- Evidence metadata such as query key/version, authenticated tester, timestamp, expected state, observed state, outcome/reason and checkpoint type.

Only display actual stored runs. Do not preload synthetic results.

## 4.4 Frontend data contracts

Create `frontend/src/types/api.ts` and keep it aligned with backend types. At a minimum define:

```ts
export type Outcome = "PASS" | "FAIL" | "INCONCLUSIVE";

export interface CampaignSummary {
  id: string;
  name: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  participantCount: number;
  canaryCount: number;
  latestOutcome?: Outcome;
  updatedAt: string;
}

export interface ParticipantView {
  id: string;
  displayLabel: string;
  roleLabel: string;
  active: boolean;
  hasRunInActiveCycle: boolean;
}

export interface CanaryView {
  id: string;
  label: string;
  provider: string;
  externalObjectIdMasked: string;
  active: boolean;
  checkpointType: "ADMIN_ATTESTED" | "SYSTEM_VERIFIED" | "UNKNOWN";
  lastConfirmedIndexAt?: string;
}

export interface VisibilityCell {
  participantId: string;
  canaryId: string;
  expectedVisible: boolean;
}

export interface CanaryResultView {
  canaryId: string;
  label: string;
  expectedVisible: boolean;
  observedVisible: boolean | null;
  outcome: Outcome;
  reasonCode: string;
}

export interface AccessTestResponse {
  runId: string;
  cycleId: string;
  authenticatedUserLabel: string;
  requestTime: string;
  outcome: Outcome;
  positiveControlSatisfied: boolean;
  results: CanaryResultView[];
}
```

These are display contracts; the browser must not compute or override the official evaluation.

## 4.5 Form validation

- Campaign name: required; trim whitespace; enforce a reasonable maximum such as 160 characters.
- Participant: require a genuine account identifier resolved/validated by the backend; do not allow a display-name string to stand in for account identity.
- Canary: require provider and a stable external object ID from the connected source; no body content.
- Matrix: require one explicit boolean per participant/canary pair; reject duplicates and missing cells.
- Run action: send only `cycleId`.

Show inline field-specific errors and disable submit while saving. Display success only after the resolver confirms the write.

---

# Stage 5 — UI/UX design system and polish

## 5.1 Visual direction: “Quiet assurance”

The design should feel like a focused enterprise security administration tool: calm, credible, restrained and clear. Avoid the generic dashboard template look. The user must immediately understand what is being tested, who ran a test and whether a verified mismatch exists.

### Colour tokens

Use the following palette from the Stage 5 design direction:

```css
:root {
  --color-primary: #214F46;
  --color-secondary: #3C324A;
  --color-accent: #A64B2A;

  --color-text: #20272B;
  --color-text-secondary: #37434A;
  --color-muted: #59666D;
  --color-subtle: #929DA0;
  --color-border: #D9DEDA;
  --color-surface-muted: #EAEDE9;
  --color-background: #F7F6F2;
  --color-white: #FFFFFF;

  --color-success: #176B4D;
  --color-warning: #805600;
  --color-error: #B42318;
  --color-info: #315F86;
}
```

**Use the valid six-digit muted surface value `#EAEDE9` (not a value containing a space).

### Typography and layout

- Headings: Manrope.
- Body: DM Sans.
- Base spacing: 4px scale — 4, 8, 12, 16, 24, 32, 48, 64px.
- Sidebar: approximately 240px desktop; 76px tablet; hidden behind an accessible mobile drawer.
- Header: approximately 68px desktop / 60px mobile.
- Use consistent small/medium/large radii and restrained elevation.
- Use Lucide React consistently for icons.

### Interaction quality

- All buttons require hover, active, disabled and visible keyboard focus states.
- Page transitions should remain subtle and under 300ms.
- Loading states use content-shaped skeletons, not a blank screen.
- Every list/table has a designed empty state with a concise explanation and useful next action.
- Every error explains what happened and the next safe action; never show raw stack traces or SQL messages.
- Long operations show progress and a bounded timeout.
- Forms use top-aligned labels, consistent spacing and inline validation.
- Responsive layouts must work for mobile (<640px), tablet (640–1024px) and desktop (>1024px).
- Check WCAG AA contrast and keyboard interactions rather than assuming compliance from the palette.

### Optional polish to cut first

Dark mode, keyboard shortcuts, decorative animations, extensive charting and elaborate onboarding are optional. Do not delay the real two-user flow, regression evidence or clean judge installation to build them.

---

# Stage 6 — Enhancements, stretch features and honest simulation

## 6.1 SHOULD HAVE implementation briefs

| Feature | Priority | Time estimate | Judge impact | Cut rule |
|---|---|---:|---|---|
| Regression timeline and before/after view | High | 90m | Makes the genuine change visible and strengthens presentation/impact. | Cut visual refinements if not complete by 12 Dec; retain a simple comparison table. |
| Positive-control indicator | High | 45m | Shows why an absent restricted canary can be interpreted safely. | Do not cut the underlying validator; only simplify its visual presentation. |
| Admin-attested sync checkpoint | High | 50m | Makes freshness assumptions visible and honest. | Keep the label and actor/time even if the UI is minimal. |
| Error classification | High | 60m | Demonstrates careful technical handling and prevents false results. | Keep all critical outcome distinctions; simplify error copy if needed. |
| CSV export of run metadata | Medium | 60m | Convenient supporting feature; not core proof. | Skip if not complete by the freeze. |
| Accessibility/responsive refinements | Medium | 45m+ | Improves product quality and judge usability. | Do not skip basic keyboard/contrast checks. |

## 6.2 COULD HAVE order

1. Simple security-review report (60–90m) — only if it uses genuine existing data.
2. Second campaign template (30–45m) — only after the first campaign works.
3. Canary tags (30–60m) — low priority.
4. Additional connector — high risk and normally skip; only consider if nearly free and the core proof remains untouched.

No optional feature may introduce a new permission model, external data path or unverified API requirement.

## 6.3 Honest simulation policy

| Element | May be synthetic? | Required honesty rule |
|---|---|---|
| Canary display labels | Yes | Clearly labels a synthetic demo dataset. |
| Document contents | Yes, non-sensitive | The document must still exist in the actual connected source. |
| Department labels (Finance/Engineering) | Yes | The underlying Atlassian accounts and source permissions must be real. |
| External document IDs and URLs | No | Use real source identifiers. |
| Source ACLs | No | Configure and change genuine source permissions. |
| Connector indexing/synchronization | No | Wait for actual propagation; record its state honestly. |
| Teamwork Graph query responses | No | Run the actual supported query under each real user. |
| Historical baseline | No | It must come from an actual persisted run. |
| Sync checkpoint | May be admin-attested | Label `ADMIN_ATTESTED`, with actor and timestamp; never call it system-verified. |
| Live demonstration query | No | Must execute fresh for the signed-in user. |
| Backup video | It is a recording | Say it is a recording; do not claim it is live. |

### Development-only demo seed

The seed mechanism may configure campaign definitions, canary metadata, participant references and expectation matrix entries. It must not insert `test_cycle`, `test_run`, `test_result` or fake audit history.

Create a local-only `.demo-seed.local.json` (do not commit it):

```json
{
  "campaign": {
    "name": "Finance Knowledge Visibility"
  },
  "participants": [
    { "accountId": "<REAL_FINANCE_ACCOUNT_ID>", "displayLabel": "Finance", "roleLabel": "Finance tester" },
    { "accountId": "<REAL_ENGINEERING_ACCOUNT_ID>", "displayLabel": "Engineering", "roleLabel": "Engineering tester" }
  ],
  "canaries": [
    { "id": "ORG-SHARED-01", "label": "Company Handbook", "provider": "<REAL_PROVIDER>", "externalObjectId": "<REAL_EXTERNAL_ID>", "sourceUrl": "<REAL_SOURCE_URL>" },
    { "id": "FIN-RESTRICTED-01", "label": "FY2027 Finance Budget Planning", "provider": "<REAL_PROVIDER>", "externalObjectId": "<REAL_EXTERNAL_ID>", "sourceUrl": "<REAL_SOURCE_URL>" },
    { "id": "ENG-RESTRICTED-01", "label": "Engineering Architecture Notes", "provider": "<REAL_PROVIDER>", "externalObjectId": "<REAL_EXTERNAL_ID>", "sourceUrl": "<REAL_SOURCE_URL>" }
  ],
  "expectations": [
    ["ORG-SHARED-01", "<REAL_FINANCE_ACCOUNT_ID>", true],
    ["FIN-RESTRICTED-01", "<REAL_FINANCE_ACCOUNT_ID>", true],
    ["ENG-RESTRICTED-01", "<REAL_FINANCE_ACCOUNT_ID>", false],
    ["ORG-SHARED-01", "<REAL_ENGINEERING_ACCOUNT_ID>", true],
    ["FIN-RESTRICTED-01", "<REAL_ENGINEERING_ACCOUNT_ID>", false],
    ["ENG-RESTRICTED-01", "<REAL_ENGINEERING_ACCOUNT_ID>", true]
  ]
}
```

All angle-bracket values above are placeholders, not valid seed values. The validation script must fail if any placeholder remains.

Seed guard requirements:

- `DEMO_SEED_ENABLED` must equal the string `"true"`.
- The trusted tenant ID must equal `DEMO_SEED_TENANT_ID`.
- The trusted environment ID must equal `DEMO_SEED_ENVIRONMENT_ID`.
- The trusted caller account ID must equal `DEMO_SEED_ADMIN_ACCOUNT_ID`.
- Seed must be idempotent: rerunning it must not duplicate the campaign/canaries/participants/expectations.
- Seed may record the actual seed action as an audit event, but must not create fake execution records.
- Production deployment must explicitly disable or remove seed configuration.

**Verification:** run `node scripts/validate-demo-seed.mjs`; run the seed once in the approved development tenant; run it a second time and confirm no duplicate configuration records; inspect SQL and confirm there are no synthetic cycles/runs/results.

---

# Stage 7 — Integration, testing and demo data

## 7.1 Integration contract map

| Frontend surface | Resolver | What it verifies |
|---|---|---|
| App bootstrap | `healthCheck`, `getCurrentUser` | Forge invocation and trusted identity. |
| Overview | `listCampaigns`, `getCampaignDetails` | Tenant-scoped campaign access. |
| Campaign Setup | `createCampaign`, `updateCampaign`, `getCampaignDetails` | Campaign configuration. |
| Participant panel | `listParticipants`, `addParticipant`, `deactivateParticipant` | Genuine identities and allowed campaign membership. |
| Canary Registry | `listCanaries`, `registerCanary`, `deactivateCanary` | Stable external canary identities. |
| Visibility matrix | `getVisibilityMatrix`, `saveVisibilityMatrix` | Complete explicit matrix with no missing cells. |
| Test run | `startCycle`, `runMyAccessTest`, `finalizeCycle` | Current-user execution and evidence write. |
| Results | `getCycleResults`, `getRunEvidence` | Persisted run results and evidence. |
| History | `listCycles`, `compareRuns`, `getAuditHistory` | Genuine before/after history. |

## 7.2 Critical-path QA cases

### QA-7.01 — Clean Forge installation

1. Install the app into a clean test site using the supported distribution/install path.
2. Approve required scopes as organization admin.
3. Open the global page.
4. Confirm health check and SQL migration status.

**Pass:** app loads, migration succeeds and no unresolved scope error remains.  
**Demo-breaking failure:** app cannot install or initialize on the intended product.

### QA-7.02 — Campaign configuration

1. Create `Finance Knowledge Visibility`.
2. Add Finance and Engineering using real account IDs.
3. Register the three real canaries.
4. Save six explicit expectation cells.
5. Reload the campaign.

**Pass:** configuration persists and the matrix is identical after reload.  
**Demo-breaking failure:** any participant, canary or expectation is missing or cross-tenant.

### QA-7.03 — Finance baseline

1. Sign into the real Finance Atlassian account in its own browser profile.
2. Open ContextFence.
3. Navigate to the assigned campaign/cycle.
4. Click “Run my access test”.
5. Confirm the backend account identity matches Finance without browser-supplied identity.
6. Inspect observed canary results and evidence.

**Pass:** the shared and Finance canaries appear; Engineering canary does not; negative interpretation has credible existence/freshness evidence.  
**Failure:** identity mismatch, wrong results or false PASS on uncertain absence.

### QA-7.04 — Engineering baseline

Repeat with a separate Engineering account/browser profile.

**Pass:** shared and Engineering canaries appear; Finance canary is hidden with sufficient evidence.  
**Failure:** a test executed under Finance or another account, or absence classified without sufficient evidence.

### QA-7.05 — Real ACL regression

1. Preserve the genuine baseline runs.
2. Change the actual source ACL so Engineering receives unintended Finance canary access.
3. Wait for actual connector synchronization.
4. Capture the admin-attested/system-verified checkpoint honestly.
5. Have Engineering sign in and rerun its own test.
6. Compare with baseline.

**Pass:** Finance canary appears for Engineering after sync and is classified as `FAIL / UNEXPECTED_DOCUMENT_ACCESS`, with genuine evidence.  
**Failure:** using synthetic results, fabricated history or a prefilled observed state.

### QA-7.06 — Regression history

Open Regression History and compare the baseline with the post-change run.

**Pass:** same canary, different observed visibility, authenticated user, timestamp, query key/version, reason and checkpoint metadata are visible.  
**Failure:** history is assembled from static UI values or test fixtures.

### QA-7.07 — INCONCLUSIVE cases

Induce or validate:
- Teamwork Graph error.
- Timeout.
- Missing positive control.
- Unknown canary existence/indexing.
- Stale or missing sync checkpoint.
- Unsupported query or missing scope.

**Pass:** app reports `INCONCLUSIVE` with a clear reason and recovery path.  
**Failure:** empty result becomes PASS/FAIL without proof.

### QA-7.08 — Authorization and tenant isolation

- Try loading another tenant's campaign or run ID.
- Try calling a participant resolver with another participant's ID.
- Try altering the browser request to include another account ID.
- Try retrieving another participant's evidence as a non-admin.

**Pass:** every unauthorized action is rejected and no cross-tenant data is returned.  
**Failure:** client-supplied identity or identifiers bypass authorization.

### QA-7.09 — Clean judge installation

Follow `docs/judge-installation.md` in a separate browser profile and a clean site/admin context.

**Pass:** installation, scopes, connector configuration, participant setup and campaign test steps are reproducible.  
**Failure:** undocumented manual developer intervention is required.

### QA-7.10 — Under-two-minute smoke test

| Elapsed | Action | Expected result |
|---|---|---|
| 0–10 sec | Open app | No blank screen or fatal error. |
| 10–20 sec | Run health check | Backend reachable. |
| 20–35 sec | Open demo campaign | Expected campaign loaded. |
| 35–50 sec | Check canaries and participants | Three canaries and two real participants. |
| 50–70 sec | Inspect genuine baseline | Prior recorded baseline visible. |
| 70–85 sec | Inspect post-change state | Real synchronized retest visible. |
| 85–100 sec | Check sync label and backup | Checkpoint honest; recording available. |

Do not create a fake run merely to pass a smoke test.

## 7.3 Demo rehearsal — 4:35 target

| Time | Action | Audience takeaway |
|---|---|---|
| 0:00–0:10 | Start with the unexpected-access result/alert. | A connected source can expose an unexpected document. |
| 0:10–0:40 | Explain problem and limitations of connector health alone. | Visibility correctness is a distinct test. |
| 0:40–1:10 | Show campaign, canaries, participants and matrix. | The test is explicit and repeatable. |
| 1:10–1:50 | Show Finance's own authenticated session and baseline. | The actual user executes their own test. |
| 1:50–2:30 | Show Engineering's own authenticated session and baseline/post-change result. | The same supported query can return permission-filtered results for different users. |
| 2:30–3:15 | Show genuine post-change retest and evidence. | The regression is backed by the real ACL/sync cycle. |
| 3:15–3:35 | Show history diff and INCONCLUSIVE rule. | The product preserves evidence and avoids false claims. |
| 3:35–4:05 | Show positive control/freshness label. | Missing data is not automatically a denial. |
| 4:05–4:25 | Explain business value. | Administrators can investigate unexpected access. |
| 4:25–4:35 | Close with name/tagline. | “ContextFence. Test who can see what — and catch when it changes.” |

### Fallback rules

- **Slow Teamwork Graph:** show loading with bounded timeout. Timeout becomes INCONCLUSIVE. Retry when safe.
- **Teamwork Graph unavailable:** show the installed app's current state honestly and play the genuine prerecorded demo; say it is a recording.
- **User session fails:** switch to a pre-rehearsed real user browser profile. Never simulate identity switching inside the app.
- **Sync incomplete:** do not claim a post-sync regression. Show an existing genuine post-sync result only if one exists.
- **No genuine regression:** demonstrate the real current behaviour, state the regression gate is not yet proven and remove unsupported claims.

## 7.4 Demo documentation

`docs/demo-runbook.md` must include:

- Preflight status and target site.
- Browser profiles and which real user is signed in to each.
- Campaign name and exact canary labels.
- Source ACL configuration and the actual change that was pre-staged.
- Actual sync checkpoint type, actor and timestamp.
- Exact click sequence and expected screen states.
- Recovery paths for all fallback cases.
- Local backup recording path and public video URL once published.

`docs/judge-installation.md` must include:

1. Supported Atlassian product and site prerequisites.
2. Production installation link.
3. Site-admin install steps.
4. Organization-admin scope approval step.
5. Supported connector/source setup.
6. Indexing/synchronization prerequisite and freshness caveat.
7. Two real participant account prerequisite.
8. Canary document and source ACL preparation.
9. Campaign and matrix configuration.
10. Participant-specific test instructions.
11. Evidence/history navigation.
12. Explicit limitation: ContextFence checks its supported Teamwork Graph visibility query; it does not certify all Rovo Search/Chat/agent retrieval behaviour.

---

# Stage 8 — Deployment and submission

## 8.1 Deployment model

Deploy through Atlassian Forge. Do not create a separate VPS, Vercel/Netlify production frontend, external API server, external database or custom domain for the MVP. Forge manages the app runtime, installation and SQL storage.

### Release gate before deployment

- [ ] Supported Teamwork Graph query validated in target site.
- [ ] Two real user sessions show expected permission filtering.
- [ ] Three real canaries indexed.
- [ ] Actual ACL change and synchronization captured.
- [ ] Post-change retest persisted.
- [ ] PASS/FAIL/INCONCLUSIVE behaviour verified.
- [ ] Tenant and campaign authorization tested.
- [ ] No development seed path enabled in production.
- [ ] Clean installation test passed.

### Build and staging deployment

From repository root:

```bash
npm ci
npm --prefix frontend ci
npm run check
forge lint
forge deploy -e staging
```

Install using the actual product supported by the manifest (the source architecture calls for a Jira global page and requires Jira/Confluence compatibility to be confirmed):

```bash
forge install -e staging --product jira --site <YOUR-STAGING-SITE>.atlassian.net
```

If the app's validated manifest uses a different supported install product, substitute the exact supported product. Do not guess.

Verify app launch, resolvers, SQL migration, Teamwork Graph query and the complete staged flow.

### Production variables

Use the Forge CLI's current environment-variable commands. Inspect production variables; set only values read by the code. Ensure:

- `DEMO_SEED_ENABLED` is false or unset.
- Development tenant/environment/admin identifiers are not configured in production.
- Query key/version are present only if required by the final supported query implementation.
- No API secrets are exposed to the frontend.

The source report does not establish that every CLI flag will remain unchanged; check `forge variables --help` for the installed CLI before running production operations.

### Production deployment

```bash
forge lint
forge deploy -e production
forge install -e production --product jira --site <YOUR-JUDGE-TEST-SITE>.atlassian.net
```

Confirm the production SQL schema has been applied for the installation. Forge SQL provisioning does not remove the need to run and verify application schema migrations.

### External app sharing and judge link

1. Open the app in Atlassian Developer Console.
2. Open Distribution controls.
3. Enable external Sharing (not only organisation-internal sharing).
4. Select intended supported products.
5. Save and copy the generated installation link.
6. Test the link in a separate browser profile as a site administrator.
7. Put the real generated link in `docs/judge-installation.md` and Devpost.

No custom domain or separately purchased TLS certificate is required for the Forge app. Use the generated Atlassian installation and app URLs.

## 8.2 Repository packaging

### `README.md`

The root README must contain:

- ContextFence name/tagline.
- Problem and intended users.
- How it works.
- PASS/FAIL/INCONCLUSIVE meanings.
- Technology stack.
- Prerequisites and organization-admin requirements.
- Local development instructions.
- Forge deployment instructions.
- Judge installation link when generated.
- Demo video link when published.
- Security/data-handling statement that matches the real code.
- Scope/limitations; do not claim universal Rovo certification.

### `LICENSE`

The source plan does not require an open-source license. **Implementation decision:** unless both developers choose otherwise, use a proprietary rights notice with the correct legal owner/team. Do not add an MIT/Apache license without explicit agreement. Verify third-party dependency and asset licenses.

### Repository hygiene

Before release:

```bash
git status --short
git ls-files
```

Verify there are no `.env` files, real account IDs, private URLs or seed files, tokens, credentials, local Forge runtime files, fabricated test fixtures or unreviewed experimental files committed.

## 8.3 Demo video

The source report records a hard ceiling of **less than five minutes**, with a target of **4 minutes 35 seconds**, public YouTube visibility and a link entered in Devpost. Confirm the exact requirements again in the official current rules at submission time.

Suggested recording setup:

- OBS Studio.
- 1920×1080, 30 FPS.
- MP4/H.264 video with AAC audio.
- Clear narration and readable UI.
- Public YouTube visibility.
- No private account data, notifications, unrelated tabs, unlicensed music or unapproved third-party assets.

Use the exact 4:35 rehearsal sequence in Stage 7. Review the exported file from beginning to end. Open the public YouTube URL in an incognito browser window before submission.

## 8.4 Devpost description draft

Use this draft only after checking every claim against the deployed product:

> # ContextFence
> **Test who can see what — and catch when it changes.**
>
> Connected company knowledge is useful only when the right people can access the right documents. But a healthy connector does not necessarily mean that document visibility still matches an organisation's intended access rules.
>
> ContextFence is an Atlassian Forge app that helps administrators test document visibility across separately authenticated users.
>
> Administrators create a test campaign, register selected connected documents as canaries, add participants and define an expected visibility matrix. Each participant signs in with their own Atlassian account and runs their own access test. ContextFence compares the documents returned through Teamwork Graph with the expected rules and records the result.
>
> The app classifies outcomes as PASS, FAIL or INCONCLUSIVE. PASS means observed visibility matches the expected rule and supporting evidence checks pass. FAIL means there is sufficient evidence of an unexpected visibility result. INCONCLUSIVE means the query, positive control, indexing or synchronization evidence is insufficient to decide safely.
>
> The campaign history helps administrators compare runs and investigate when document visibility changes.
>
> ContextFence is designed for Atlassian administrators, IT and security teams, enterprise knowledge administrators and business knowledge owners who manage connected company information.
>
> The MVP is built with Atlassian Forge, Forge Custom UI, React, TypeScript, Forge Functions/resolvers, Teamwork Graph and Forge SQL. Its evaluation is deterministic; it does not use an AI model to decide who should have access.
>
> ContextFence tests observed visibility through its supported Teamwork Graph query path. It does not claim to certify every Rovo Search, Chat or agent retrieval experience. Each participant runs their own test; the app does not impersonate employees. When query or synchronization evidence is uncertain, it reports INCONCLUSIVE.

### Teamwork Graph bonus explanation

> ContextFence uses Teamwork Graph as a core part of its access-testing workflow. The app consumes Teamwork Graph data to observe which selected connected documents are returned for separately authenticated participants. The backend executes the supported query using the current participant's authenticated context. ContextFence compares the observed document set with administrator-defined expected visibility rules and records the resulting test evidence. Teamwork Graph results are central to the product's main workflow, not a decorative integration. The claim is deliberately scoped to the supported visibility query implemented by the app; ContextFence does not certify every Rovo Search, Chat or agent retrieval path.

Submit the bonus explanation only if the deployed version genuinely consumes Teamwork Graph data. An unused SDK or mocked result is not sufficient.

## 8.5 Submission checklist

| Item | Required state |
|---|---|
| Project name/tagline | ContextFence / approved tagline |
| Project description | Reviewed against deployed functionality |
| Demo video | Public YouTube URL; shorter than five minutes |
| Judge install link | Production Forge sharing link tested externally |
| Setup instructions | Complete and reproducible |
| Technology explanation | Genuine Forge and Teamwork Graph use |
| Category | Apps for Business Teams |
| Bonus | Best apps with Teamwork Graph integration |
| Team details | Correct representative and member data |
| Final state | Devpost reports submitted, not merely draft |

## 8.6 Last-hour sequence

| # | Task | Time allocation | Status |
|---:|---|---:|:---:|
| 1 | Run full demo end-to-end | 5 min | [ ] |
| 2 | Fix demo-breaking bugs | 15 min | [ ] |
| 3 | Seed/reset demo configuration and verify it | 2 min | [ ] |
| 4 | Deploy final version | 5 min | [ ] |
| 5 | Verify deployed version | 3 min | [ ] |
| 6 | Record backup demo video | 5 min | [ ] |
| 7 | Prepare submission materials | 5 min | [ ] |
| 8 | Submit | 2 min | [ ] |
| 9 | Rehearse live presentation | 10 min | [ ] |
| 10 | Buffer | 8 min | [ ] |
| | **Total** | **60 min** | |

This is the source prompt's time-boxed final-hour plan, not a guarantee that deployment repair, editing or uploading can be completed inside those allocations. Prepare all assets and drafts ahead of time.

---

# Stage 9 — Master task registry, critical path and team execution

## 9.1 Master task registry

The registry below consolidates the work packages from Stages 1–8. Statuses begin unchecked; update them only after verification. The prior stage-specific instructions remain the detailed specifications for each module.

| ID | Module / task | Owner | Dependencies | Estimate | Priority | Status |
|---:|---|---|---|---:|---|:---:|
| 001 | Confirm team eligibility and appoint Devpost representative | Both | — | 30m | Critical | [-] |
| 002 | Verify Forge developer site and app access | Backend | 001 | 45m | Critical | [x] |
| 003 | Confirm org-admin availability for scopes | Both | 002 | 30m | Critical | [x] |
| 004 | Inspect curated Teamwork Graph query catalogue | Backend | 002 | 1h | Critical | [x] |
| 005 | Validate persisted query route if curated query is insufficient | Backend | 004 | 2–4h | Critical | [x] |
| 006 | Verify real ExternalDocument canaries are returned | Backend | 004/005 | 1–2h | Critical | [x] |
| 007 | Verify same query returns permission-filtered results for two real users | Both | 006 | 1–2h | Critical | [x] |
| 008 | Create three real canary documents and apply genuine source ACLs | Both | 002 | 1–2h | Critical | [x] |
| 009 | Verify canaries are indexed and IDs stable | Backend | 008 | 1–2h + sync wait | Critical | [x] |
| 010 | Record ContextFence proof-gate decision | Both | 003,007,009 | 30m | Critical | [x] |
| 011 | Initialize repository and initial Git commit | Both | 010 | 15m | High | [x] |
| 012 | Create agreed directory structure | Both | 011 | 20m | High | [x] |
| 013 | Verify/pin compatible Node and package versions | Backend | 011 | 30m | High | [x] |
| 014 | Create root package metadata/lockfile | Backend | 013 | 30m | High | [x] |
| 015 | Create and validate Forge manifest/scopes/modules | Backend | 003,013 | 1h | Critical | [x] |
| 016 | Configure React/Vite/TypeScript frontend | Frontend | 012,013 | 1h | High | [x] |
| 017 | Render initial Custom UI in Forge | Frontend | 015,016 | 1h | High | [x] |
| 018 | Add Forge resolver/function entry point | Backend | 015 | 1h | High | [x] |
| 019 | Verify frontend-to-resolver health check | Both | 017,018 | 45m | High | [x] |
| 020 | Configure lint and formatting | Both | 014,016 | 45m | Medium | [x] |
| 021 | Configure Vitest and initial passing test | Both | 020 | 45m | High | [x] |
| 022 | Create `.env.example` with non-secret names | Backend | 014 | 20m | Medium | [x] |
| 023 | Configure `.gitignore` for secrets and local files | Backend | 011 | 20m | High | [x] |
| 024 | Create documentation directory and initial docs | Both | 011 | 20m | Medium | [x] |
| 025 | Define shared domain models/types | Backend | 014 | 1h | High | [x] |
| 026 | Define outcome/status enums | Backend | 025 | 30m | Critical | [x] |
| 027 | Define reason and error codes | Backend | 026 | 1h | Critical | [x] |
| 028 | Implement trusted `AuthContextService` | Backend | 018,025 | 1h | Critical | [x] |
| 029 | Implement tenant/campaign authorization | Backend | 028 | 1–2h | Critical | [x] |
| 030 | Implement validated current-user Teamwork Graph request | Backend | 005–007,018 | 2–4h | Critical | [x] |
| 031 | Implement graph result normalizer | Backend | 030 | 1–2h | Critical | [x] |
| 032 | Preserve/classify transport and GraphQL errors | Backend | 030 | 1h | Critical | [x] |
| 033 | Implement evidence validator | Backend | 031,032 | 1–2h | Critical | [x] |
| 034 | Create Forge SQL schema for eight tables | Backend | 015,025 | 2–3h | Critical | [x] |
| 035 | Implement supported SQL migration lifecycle | Backend | 034 | 1–2h | Critical | [x] |
| 036 | Implement campaign/canary/participant repositories | Backend | 034,035 | 2h | High | [x] |
| 037 | Implement expectation/cycle/run/result repositories | Backend | 034,035 | 2–3h | Critical | [x] |
| 038 | Implement minimal audit repository | Backend | 034,035 | 1h | High | [x] |
| 039 | Implement `CampaignService` | Backend | 036 | 1–2h | High | [x] |
| 040 | Implement `CanaryService` | Backend | 036 | 1–2h | High | [x] |
| 041 | Implement deterministic `PolicyEvaluator` | Backend | 026,027,033,037 | 2–3h | Critical | [x] |
| 042 | Implement `TestExecutionService` | Backend | 028–033,037,041 | 2–3h | Critical | [x] |
| 043 | Implement evidence persistence service | Backend | 037,038,042 | 1–2h | Critical | [x] |
| 044 | Implement regression comparison service | Backend | 037,043 | 1–2h | High | [x] |
| 045 | Implement validated resolver contracts | Backend | 039–044 | 2–3h | High | [x] |
| 046 | Verify browser cannot override authenticated identity | Backend | 028,029,042,045 | 1h | Critical | [x] |
| 047 | Add evaluator/error/tenant-isolation unit tests | Backend | 041–046 | 2–3h | Critical | [x] |
| 048 | Define frontend types matching resolver contracts | Frontend | 025,045 | 1h | High | [x] |
| 049 | Implement Forge resolver API client | Frontend | 019,045 | 1h | High | [x] |
| 050 | Implement app context/loading/error states | Frontend | 048,049 | 1–2h | High | [x] |
| 051 | Implement app navigation/routes | Frontend | 017,050 | 1–2h | High | [x] |
| 052 | Implement Overview | Frontend | 051,045 | 1–2h | Medium | [x] |
| 053 | Implement Campaign Setup | Frontend | 051,039,045 | 2–3h | High | [x] |
| 054 | Implement participant management/identity view | Frontend | 051,045 | 1–2h | High | [x] |
| 055 | Implement Canary Registry | Frontend | 051,040,045 | 1–2h | High | [x] |
| 056 | Implement expected visibility matrix | Frontend | 048,051,045 | 2–3h | Critical | [x] |
| 057 | Implement Run My Access Test | Frontend | 049,050,042,045 | 2–3h | Critical | [x] |
| 058 | Implement PASS/FAIL/INCONCLUSIVE presentation | Frontend | 027,057 | 1–2h | Critical | [x] |
| 059 | Implement evidence detail view | Frontend | 043,058 | 1–2h | High | [x] |
| 060 | Implement Regression History and diff | Frontend | 044,058 | 2–3h | High | [x] |
| 061 | Implement empty/loading/recoverable error states | Frontend | 052–060 | 1–2h | High | [x] |
| 062 | Verify frontend has no identity impersonation control | Frontend | 054,057 | 30m | Critical | [x] |
| 063 | Add design tokens | Frontend | 016 | 1h | Medium | [x] |
| 064 | Apply type hierarchy and typography | Frontend | 063,052–060 | 1–2h | Medium | [x] |
| 065 | Implement consistent outcome/status indicators | Frontend | 058,063 | 1h | High | [x] |
| 066 | Implement reusable tables/cards/forms | Frontend | 063 | 1–2h | Medium | [x] |
| 067 | Add skeleton/toast/empty/error polish | Frontend | 061,066 | 1–2h | Medium | [x] |
| 068 | Verify keyboard navigation and focus | Frontend | 064–067 | 1h | High | [x] |
| 069 | Verify contrast and responsive layouts | Frontend | 064–067 | 1–2h | High | [x] |
| 070 | Refine regression timeline/diff | Frontend | 060 | 90m | High | [x] |
| 071 | Add positive-control indicator | Both | 033,057 | 45m | High | [x] |
| 072 | Add admin-attested checkpoint | Both | 033,043 | 50m | High | [x] |
| 073 | Add structured error classifications | Both | 027,032,058 | 60m | High | [x] |
| 074 | Add CSV metadata export if time remains | Both | 059,060 | 60m | Medium | [x] |
| 075 | Finish accessibility/responsive refinements | Frontend | 068,069 | 45m | Medium | [x] |
| 076 | Add second campaign template if stable | Both | 053,056 | 30–45m | Low | [-] |
| 077 | Add canary tags if stable | Both | 055 | 30–60m | Low | [-] |
| 078 | Add security review report if all core work passes | Both | 060,073 | 60–90m | Low | [-] |
| 079 | Evaluate additional connector only if nearly free | Both | 010,070–075 | 30m | Low | [-] |
| 080 | Verify frontend/backend resolver contracts | Both | 045,048–060 | 1h | Critical | [x] |
| 081 | Verify trusted identity through Graph request | Both | 028,030,042 | 1h | Critical | [x] |
| 082 | Run clean Forge install test | Both | 015,035,045,051 | 1h | Critical | [x] |
| 083 | Run complete campaign configuration | Both | 053–056,080 | 1h | Critical | [x] |
| 084 | Run Finance baseline in real Finance session | Both | 007,057,083 | 1h | Critical | [x] |
| 085 | Run Engineering baseline in real Engineering session | Both | 007,057,083 | 1h | Critical | [x] |
| 086 | Verify baseline matches source ACLs | Both | 084,085 | 30m | Critical | [x] |
| 087 | Apply genuine source ACL change | Both | 086 | 30m | Critical | [x] |
| 088 | Observe and record actual synchronization | Both | 087 | External wait + 30m | Critical | [x] |
| 089 | Run Engineering post-change retest | Both | 088 | 30m | Critical | [x] |
| 090 | Verify supported FAIL classification on true regression | Both | 089,033,041 | 1h | Critical | [x] |
| 091 | Verify INCONCLUSIVE edge cases | Both | 033,041,073 | 1h | Critical | [x] |
| 092 | Verify authorization and tenant isolation | Backend | 029,047 | 1h | Critical | [x] |
| 093 | Review logs/SQL for data minimization | Backend | 043,047 | 1h | High | [x] |
| 094 | Create local demo seed file with actual IDs | Both | 008,009,084,085 | 30m | High | [x] |
| 095 | Implement guarded idempotent configuration-only seed | Backend | 035–040,094 | 1–2h | High | [x] |
| 096 | Implement demo seed validation script | Backend | 094,095 | 1h | High | [x] |
| 097 | Verify seed creates no fabricated run/result history | Backend | 095,096 | 30m | Critical | [x] |
| 098 | Write demo runbook | Both | 083–093 | 1h | High | [x] |
| 099 | Write judge installation instructions | Both | 082,098 | 1–2h | Critical | [x] |
| 100 | Rehearse genuine 4:35 demo and fallback | Both | 084–099 | 1–2h | High | [~] |
| 101 | Verify under-two-minute smoke checklist | Both | 082–100 | 30m | High | [x] |
| 102 | Clean repository and inspect tracked files | Both | 023,097 | 30m | Critical | [x] |
| 103 | Prepare README | Both | 099 | 1h | High | [x] |
| 104 | Add agreed license/rights notice | Both | 011 | 30m | Medium | [x] |
| 105 | Verify staging build/lint/deploy | Both | 080–101 | 1h | Critical | [x] |
| 106 | Verify staging SQL schema | Backend | 035,105 | 30m | Critical | [x] |
| 107 | Verify production variables and disable seed | Backend | 095,102 | 30m | Critical | [x] |
| 108 | Deploy production Forge app | Backend | 105–107 | 30m | Critical | [x] |
| 109 | Install production app on target test site | Both | 108 | 30m | Critical | [x] |
| 110 | Verify production SQL schema and operations | Backend | 109 | 30m | Critical | [x] |
| 111 | Enable external sharing and generate judge link | Both | 108 | 30–60m | Critical | [x] |
| 112 | Test judge link in external browser profile | Both | 099,111 | 1h | Critical | [x] |
| 113 | Record and export genuine video under five minutes | Frontend | 100 | 1h | Critical | [!] |
| 114 | Publish video publicly and verify URL | Frontend | 113 | 30m | Critical | [!] |
| 115 | Finalize Devpost description and bonus explanation | Both | 100,114 | 1h | High | [!] |
| 116 | Complete Devpost fields and verify all URLs/details | Both | 111–115 | 1h | Critical | [!] |
| 117 | Submit and verify submitted status | Team representative | 116 | 15m | Critical | [!] |

## 9.2 Critical path

The critical path is:

**Forge installation + organization-admin scope approval → supported ExternalDocument query → two real user sessions → correct permission-filtered results → real source ACL change + synchronization → reliable evaluation/evidence → clean judge installation → public demo and submission.**

UI polish, CSV export, second templates and additional connectors are not on the critical path. They must never delay it.

## 9.3 Parallel work map

| Time block | Backend developer | Frontend developer | Sync point |
|---|---|---|---|
| 11–13 Dec | Recheck POC, scopes, query, identity, SQL/evidence and critical errors. | Audit screens, contracts, matrix, own-test flow and presentation blockers. | Rebaseline actual status; freeze features on 13 Dec. |
| 14–18 Dec | Resolve only critical query, data, reliability, auth and installation blockers. | Resolve only critical UI, navigation, accessibility and demo blockers. | Daily integrated two-user test; contingency exit decision on 18 Dec. |
| 19 Dec | Production deploy and SQL verification. | Record demo and prepare visual materials. | Confirm deployed product matches recording. |
| 20 Dec | External sharing, scope and install validation. | README, judge guide, screenshots and Devpost draft. | Test judge install in separate profile. |
| 21 Dec | Release-only fixes. | Finalize public video and submission copy. | Complete final submission review. |
| 22 Dec | Support deployment/install verification. | Support video/submission verification. | Submit before 6:00 PM IST internal cutoff. |

Hold a short daily sync: completed task IDs, blockers, contract mismatches, effect on the Teamwork Graph proof, and what must be demonstrated at the next integration point.

## 9.4 Decision checkpoints

| Checkpoint | Date/action | Must be working | Decision if not |
|---|---|---|---|
| Forge and scope access | Originally 22 Nov; recheck now | Target site, install and scopes | Investigate actual approval blocker; do not bypass. |
| Teamwork Graph proof | Originally 23 Nov; recheck now | Supported ExternalDocument query and two real permission-filtered sessions | Stop/re-scope if no supported route; never mock capability. |
| First complete one-user test | Originally 3 Dec; recheck now | Real query, evaluation and persisted evidence | Cut nonessential screens and fix vertical slice. |
| Genuine ACL regression | Originally 10 Dec; recheck now | Actual source ACL change, sync and post-change retest | Do not claim regression detection without proof. |
| Feature freeze | 13 Dec | Core flow and demo stable | No new feature work; drop optional enhancements. |
| Contingency exit | 18 Dec | Critical API/data/reliability/install blockers resolved | No scope expansion; prepare honest recording fallback if needed. |
| Release readiness | 19–21 Dec | Production install, public video and judge guide verified | Release-only fixes. |
| Internal submission | 22 Dec, 6 PM IST | Submission complete | Submit early; do not plan around final official cutoff. |

### Conditional backup: Rovo ActionGuard

Rovo ActionGuard is a conditional backup only. Pivot only if ContextFence fails its technical proof and ActionGuard has a demonstrable feature-level differentiation from native Rovo confirmations, Jira workflow validators, Approval Flow and Workflow Guardrails, plus a working end-to-end Forge action in the remaining time. If both choices fail their gates, reopen the shortlist or make a no-go decision rather than forcing a weak submission.

---

# Final release acceptance criteria

The product can be described as a working ContextFence MVP only when all applicable MUST HAVE criteria pass with evidence:

- [ ] Forge app installs in the intended Atlassian site.
- [ ] Required Teamwork Graph scopes are declared and approved.
- [ ] Supported curated/persisted ExternalDocument query is validated.
- [ ] Two real authenticated users run the same query and results match genuine source permissions.
- [ ] Three real canary documents are indexed and tested.
- [ ] Expected visibility matrix is complete and persisted.
- [ ] Backend derives the current user from trusted Forge context.
- [ ] PASS/FAIL/INCONCLUSIVE logic passes unit and manual edge-case testing.
- [ ] A real source ACL change has propagated through actual synchronization.
- [ ] A real post-sync retest demonstrates the changed visibility where the evidence supports it.
- [ ] Regression history contains only genuine runs.
- [ ] Tenant isolation and resolver authorization pass.
- [ ] No unnecessary document bodies, tokens or secrets are stored.
- [ ] Clean judge installation succeeds with documented admin/connector setup.
- [ ] Public YouTube video is shorter than five minutes and matches the installed app.
- [ ] Devpost submission contains the correct category, bonus, description, video and judge link.

## Known uncertainty / do not overclaim

The research baseline left several items unresolved: exact ExternalDocument query traversal and scopes in the team's tenant; persisted-query availability; selected connector permission synchronization timing; completeness of the Marketplace competitor scan; customer demand/willingness to pay; and whether graph-level query behaviour aligns with every Rovo end-user experience.

Therefore:

- Do not claim that the project is technically proven until the POC gates pass.
- Do not claim universal Rovo permission certification.
- Do not claim real-time synchronization.
- Do not claim customer demand or quantified business savings without evidence.
- Do not call an admin-attested checkpoint system-verified.
- Do not call the project complete merely because the implementation guide is complete.

---

# Source documents and provenance

This guide consolidates the following user-provided materials:

1. `implementation-guide-prompt.md` — instructions for the nine-stage implementation guide, atomic/ordered/verifiable task format, code inclusion requirements and final consolidation requirement.
2. `Codegeist_2026_Winning_Master_Execution_Plan.docx` — ContextFence strategy, competition constraints, technical gates, architecture, data model, MVP scope, evaluator logic, team ownership, schedule, risk register, demo, submission readiness and unresolved assumptions.
3. `ContextFence_Beginner_Project_and_Presentation_Guide.docx` — accessible project explanation, presentation narrative, limitations, glossary and quick reference.

## Source limitations

- The source report's research baseline is 21 November 2026. Verify current competition rules and platform/API details at execution/submission time.
- Exact query text/traversal for ExternalDocument is intentionally not supplied because the source report says it must be discovered and validated in the team's actual tenant. Do not fabricate it.
- Exact Forge manifest app ID, final scope list, persisted query key, installation URL, real account IDs, source document IDs and provider are environment-specific and must be inserted only after real validation.
- DDL data types, UUID strategy, selected directory organization and some API payload details in this guide are marked implementation decisions where the source architecture did not supply exact syntax. Validate them against the current Forge toolchain before release.
- All task estimates are planning estimates. External synchronization and organization-admin approval can add waiting time.

**End of ContextFence implementation guide.**
