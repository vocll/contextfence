# ContextFence Architecture

> **Status:** Initial architecture documentation (aligned with Stage 1–3 specifications). Live Teamwork Graph query contract and manifest scopes remain pending POC validation on the target Atlassian Forge tenant.

## Overview

ContextFence is an Atlassian Forge app (`jira:globalPage` Custom UI surface) for repeatable document-visibility testing against Atlassian Teamwork Graph.

```text
Participant / Admin Browser (Forge Custom UI - React + TypeScript)
  └─ @forge/bridge invoke()
       └─ Forge Functions / Resolvers (Node.js + TypeScript)
            ├─ AuthContextService (trusted Forge invocation context)
            ├─ Campaign / Canary / Participant / Matrix services
            ├─ TeamworkGraphService (api.asUser() validated query)
            ├─ QueryResultNormalizer + EvidenceValidator + PolicyEvaluator
            └─ Forge SQL Repositories (8 tenant-scoped tables)
```

## Core Components

1. **Trusted Identity Boundary (`AuthContextService`)**
   - Derives `accountId`, `tenantId`, and `environmentId` solely from Forge's authenticated invocation context.
   - Never accepts `accountId` or impersonation targets from the browser.

2. **Teamwork Graph Execution (`TeamworkGraphService`)**
   - Executes only the validated curated or registered persisted query as the currently signed-in user (`api.asUser()`).
   - Preserves transport and GraphQL-level errors separately from data; enforces bounded timeouts.

3. **Deterministic Classification (`EvidenceValidator` + `PolicyEvaluator`)**
   - Classifies each canary strictly into `PASS`, `FAIL`, or `INCONCLUSIVE`.
   - Missing documents are treated as ambiguous (`INCONCLUSIVE`) unless query execution, positive control, existence confirmation, and sync freshness are all sufficient.

4. **Tenant-Scoped Persistence (Forge SQL)**
   - Eight logical tables: `test_plan`, `canary_document`, `test_participant`, `visibility_expectation`, `test_cycle`, `test_run`, `test_result`, `audit_event`.
   - Every query scopes explicitly on `tenant_id` with application-generated UUIDs and parameterized SQL.

## Scope Limitations

- ContextFence evaluates observed visibility via its supported Teamwork Graph query path.
- It does not certify every Rovo Search, Chat, or agent retrieval experience.
- It performs deterministic evaluation only (no LLM/ML permission decisions, no DLP, no automatic ACL remediation).
