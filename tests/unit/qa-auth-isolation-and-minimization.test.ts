import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { CheckpointType, CycleStatus, RunStatus } from "../../src/domain/enums";
import { ErrorCode } from "../../src/domain/errors";
import { sanitizeAuditPayload } from "../../src/repositories/audit.repository";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { buildResolverDefinitions } from "../../src/resolvers";
import { createAppContainer, type ResolverEnvelope } from "../../src/resolvers/shared";
import { AuthContextService } from "../../src/services/auth-context.service";
import { logEvent } from "../../src/shared/logger";

function makeQaAuthExecutor() {
  const planId = "11111111-1111-4111-8111-111111111111";
  const cycleId = "44444444-4444-4444-8444-444444444441";
  const runFinId = "55555555-5555-4555-8555-555555555501";
  const runEngId = "55555555-5555-4555-8555-555555555502";
  const partFinId = "22222222-2222-4222-8222-222222222201";
  const partEngId = "22222222-2222-4222-8222-222222222202";
  const nowSql = "2026-12-11 10:00:00.000";

  const db = {
    test_plan: [
      {
        id: planId,
        tenant_id: "tenant-1",
        name: "QA 7.08 Authorization Audit",
        status: "ACTIVE",
        created_by: "acc-admin",
        created_at: nowSql,
        updated_at: nowSql,
      },
    ],
    canary_document: [
      {
        id: "33333333-3333-4333-8333-333333333301",
        tenant_id: "tenant-1",
        plan_id: planId,
        provider: "google_drive",
        external_object_id: "secret-doc-external-id-9999",
        label: "Company Handbook",
        source_url: null,
        active: 1,
        is_positive_control: 1,
        last_confirmed_index_at: nowSql,
        checkpoint_type: CheckpointType.ADMIN_ATTESTED,
        checkpoint_actor_account_id: "acc-admin",
        created_at: nowSql,
        updated_at: nowSql,
      },
    ],
    test_participant: [
      {
        id: partFinId,
        tenant_id: "tenant-1",
        plan_id: planId,
        account_id: "acc-finance",
        display_label: "Finance",
        role_label: "Finance",
        active: 1,
        created_at: nowSql,
        updated_at: nowSql,
      },
      {
        id: partEngId,
        tenant_id: "tenant-1",
        plan_id: planId,
        account_id: "acc-eng",
        display_label: "Engineering",
        role_label: "Engineering",
        active: 1,
        created_at: nowSql,
        updated_at: nowSql,
      },
    ],
    test_cycle: [
      {
        id: cycleId,
        tenant_id: "tenant-1",
        plan_id: planId,
        started_by: "acc-admin",
        started_at: nowSql,
        completed_at: nowSql,
        status: CycleStatus.COMPLETED,
      },
    ],
    test_run: [
      {
        id: runFinId,
        tenant_id: "tenant-1",
        cycle_id: cycleId,
        participant_id: partFinId,
        authenticated_account_id: "acc-finance",
        query_key_version: "twg-v1",
        request_time: nowSql,
        status: RunStatus.COMPLETED,
        error_code: null,
        positive_control_satisfied: 1,
      },
      {
        id: runEngId,
        tenant_id: "tenant-1",
        cycle_id: cycleId,
        participant_id: partEngId,
        authenticated_account_id: "acc-eng",
        query_key_version: "twg-v1",
        request_time: nowSql,
        status: RunStatus.COMPLETED,
        error_code: null,
        positive_control_satisfied: 1,
      },
    ],
    test_result: [
      {
        id: "66666666-6666-4666-8666-666666666601",
        tenant_id: "tenant-1",
        run_id: runFinId,
        canary_id: "33333333-3333-4333-8333-333333333301",
        expected_visible: 1,
        observed_visible: 1,
        outcome: "PASS",
        reason_code: "EXPECTED_VISIBILITY_MATCH",
        created_at: nowSql,
      },
      {
        id: "66666666-6666-4666-8666-666666666602",
        tenant_id: "tenant-1",
        run_id: runEngId,
        canary_id: "33333333-3333-4333-8333-333333333301",
        expected_visible: 1,
        observed_visible: 1,
        outcome: "PASS",
        reason_code: "EXPECTED_VISIBILITY_MATCH",
        created_at: nowSql,
      },
    ],
  };

  const executor: SqlExecutor = {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      const tenantId = params[0];
      if (statement.includes("FROM test_plan")) {
        return db.test_plan.filter((r) => r.tenant_id === tenantId && r.id === params[1]) as Row[];
      }
      if (statement.includes("FROM canary_document")) {
        return db.canary_document.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_participant")) {
        if (statement.includes("AND account_id = ?")) {
          return db.test_participant.filter(
            (r) =>
              r.tenant_id === tenantId && r.plan_id === params[1] && r.account_id === params[2],
          ) as Row[];
        }
        return db.test_participant.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_cycle")) {
        return db.test_cycle.filter((r) => r.tenant_id === tenantId && r.id === params[1]) as Row[];
      }
      if (statement.includes("FROM test_run")) {
        if (statement.includes("AND id = ?")) {
          return db.test_run.filter((r) => r.tenant_id === tenantId && r.id === params[1]) as Row[];
        }
        return db.test_run.filter(
          (r) => r.tenant_id === tenantId && r.cycle_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_result")) {
        return db.test_result.filter(
          (r) => r.tenant_id === tenantId && r.run_id === params[1],
        ) as Row[];
      }
      return [];
    },
    async execute() {
      return {
        affectedRows: 1,
        fieldCount: 0,
        info: "",
        insertId: 0,
        serverStatus: 0,
        warningStatus: 0,
      };
    },
  };

  return { executor, planId, cycleId, runFinId, runEngId, partFinId };
}

describe("QA-7.08 Authorization and cross-participant isolation (Task 092)", () => {
  it("blocks non-admin participants from reading another participant's evidence or mutating config", async () => {
    const { executor, planId, cycleId, runFinId, runEngId, partFinId } = makeQaAuthExecutor();
    const container = createAppContainer({
      sqlExecutor: executor,
      authContextService: new AuthContextService({ getAppContext: () => undefined }),
      ensureMigrated: async () => undefined,
    });
    const handler = buildResolverDefinitions(container);

    const callAs = async <T>(accountId: string, functionKey: string, payload: unknown) =>
      (await handler(
        { call: { functionKey, payload }, context: {} },
        { installContext: "tenant-1", principal: { accountId } },
      )) as ResolverEnvelope<T>;

    // Non-admin Engineering cannot inspect Finance run evidence directly or via compareRuns.
    const directEvidence = await callAs("acc-eng", "getRunEvidence", { runId: runFinId });
    expect(directEvidence.ok).toBe(false);
    if (!directEvidence.ok) {
      expect(directEvidence.error.code).toBe(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN);
    }

    const crossCompare = await callAs("acc-eng", "compareRuns", {
      earlierRunId: runFinId,
      laterRunId: runEngId,
    });
    expect(crossCompare.ok).toBe(false);
    if (!crossCompare.ok) {
      expect(crossCompare.error.code).toBe(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN);
    }

    // getCycleResults for a non-admin returns only that participant's own run.
    const engCycleRes = await callAs<{ runs: Array<{ runId: string }> }>(
      "acc-eng",
      "getCycleResults",
      { cycleId },
    );
    expect(engCycleRes.ok).toBe(true);
    if (engCycleRes.ok) {
      expect(engCycleRes.data.runs.map((r) => r.runId)).toEqual([runEngId]);
    }

    // Non-admin participant is blocked from all admin configuration mutations.
    for (const [fn, payload] of [
      ["updateCampaign", { campaignId: planId, name: "Hijacked" }],
      ["archiveCampaign", { campaignId: planId }],
      [
        "registerCanary",
        {
          campaignId: planId,
          provider: "google_drive",
          externalObjectId: "ext-x",
          label: "Rogue Canary",
        },
      ],
      [
        "addParticipant",
        { campaignId: planId, accountId: "acc-rogue", displayLabel: "Rogue", roleLabel: "X" },
      ],
      ["deactivateParticipant", { campaignId: planId, participantId: partFinId }],
      ["saveVisibilityMatrix", { campaignId: planId, expectations: [] }],
      ["getAuditHistory", { campaignId: planId }],
    ] as const) {
      const denied = await callAs("acc-eng", fn, payload);
      expect(denied.ok, `Expected ${fn} to fail for non-admin`).toBe(false);
      if (!denied.ok) {
        expect(denied.error.code).toBe(ErrorCode.FORBIDDEN_ADMIN_ONLY);
      }
    }
  });
});

describe("Logs, SQL schema, and API response data minimization (Task 093)", () => {
  it("stores zero document body/content or credential columns in schema SQL and redacts nested audit/log payloads", async () => {
    const schemaSql = readFileSync(
      resolve(process.cwd(), "src", "migrations", "001_initial_schema.sql"),
      "utf8",
    );
    expect(schemaSql).not.toMatch(/\b(document_body|body|raw_response|oauth_token|password)\b/i);

    const { executor, planId } = makeQaAuthExecutor();
    const container = createAppContainer({
      sqlExecutor: executor,
      authContextService: new AuthContextService({ getAppContext: () => undefined }),
      ensureMigrated: async () => undefined,
    });
    const handler = buildResolverDefinitions(container);

    const detailsRes = (await handler(
      { call: { functionKey: "getCampaignDetails", payload: { campaignId: planId } }, context: {} },
      { installContext: "tenant-1", principal: { accountId: "acc-admin" } },
    )) as ResolverEnvelope<unknown>;

    const serialized = JSON.stringify(detailsRes);
    expect(serialized).not.toContain("secret-doc-external-id-9999");
    expect(serialized).toContain("secret…9999");
    expect(serialized).not.toContain('"accountId":"acc-finance"');

    const sanitizedAudit = sanitizeAuditPayload({
      nested: {
        externalObjectId: "raw-id-should-redact",
        token: "secret-token",
        externalObjectIdMasked: "raw-id…dact",
      },
    });
    const parsedAudit = JSON.parse(sanitizedAudit ?? "{}") as {
      nested: Record<string, string>;
    };
    expect(parsedAudit.nested.externalObjectId).toBe("[REDACTED]");
    expect(parsedAudit.nested.token).toBe("[REDACTED]");
    expect(parsedAudit.nested.externalObjectIdMasked).toBe("raw-id…dact");

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    logEvent("warn", "Sanity check", {
      externalObjectId: "full-external-id",
      authorization: "Bearer secret",
    });
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('"externalObjectId":"[REDACTED]"'),
    );
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('"authorization":"[REDACTED]"'));
    warnSpy.mockRestore();
  });
});
