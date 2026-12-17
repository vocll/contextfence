import { describe, expect, it } from "vitest";
import { CheckpointType, CycleStatus } from "../../src/domain/enums";
import { ErrorCode } from "../../src/domain/errors";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { buildResolverDefinitions } from "../../src/resolvers";
import { createAppContainer, type ResolverEnvelope } from "../../src/resolvers/shared";
import { AuthContextService } from "../../src/services/auth-context.service";
import { TeamworkGraphService } from "../../src/services/teamwork-graph.service";

function makeTamperTestSql() {
  const planId = "11111111-1111-4111-8111-111111111111";
  const cycleId = "44444444-4444-4444-8444-444444444441";
  const nowSql = new Date().toISOString().replace("T", " ").slice(0, 23);

  const db = {
    test_plan: [
      {
        id: planId,
        tenant_id: "tenant-1",
        name: "Finance Knowledge Visibility",
        status: "ACTIVE",
        created_by: "acc-admin",
        created_at: nowSql,
        updated_at: nowSql,
      },
    ],
    canary_document: [
      {
        id: "can-shared",
        tenant_id: "tenant-1",
        plan_id: planId,
        provider: "sharepoint",
        external_object_id: "ext-shared",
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
        id: "part-fin",
        tenant_id: "tenant-1",
        plan_id: planId,
        account_id: "acc-finance",
        display_label: "Finance",
        role_label: "Finance tester",
        active: 1,
        created_at: nowSql,
        updated_at: nowSql,
      },
      {
        id: "part-eng",
        tenant_id: "tenant-1",
        plan_id: planId,
        account_id: "acc-eng",
        display_label: "Engineering",
        role_label: "Engineering tester",
        active: 1,
        created_at: nowSql,
        updated_at: nowSql,
      },
    ],
    visibility_expectation: [
      {
        id: "e1",
        tenant_id: "tenant-1",
        plan_id: planId,
        participant_id: "part-fin",
        canary_id: "can-shared",
        expected_visible: 1,
        created_at: nowSql,
        updated_at: nowSql,
      },
      {
        id: "e2",
        tenant_id: "tenant-1",
        plan_id: planId,
        participant_id: "part-eng",
        canary_id: "can-shared",
        expected_visible: 1,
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
        completed_at: null,
        status: CycleStatus.RUNNING,
      },
    ],
    test_run: [] as Array<Record<string, unknown>>,
    test_result: [] as Array<Record<string, unknown>>,
    audit_event: [] as Array<Record<string, unknown>>,
  };

  const executor: SqlExecutor = {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      if (statement.includes("FROM test_plan")) {
        return db.test_plan.filter((r) => r.tenant_id === params[0] && r.id === params[1]) as Row[];
      }
      if (statement.includes("FROM canary_document")) {
        return db.canary_document.filter(
          (r) => r.tenant_id === params[0] && r.plan_id === params[1] && r.active === 1,
        ) as Row[];
      }
      if (statement.includes("FROM test_participant")) {
        if (statement.includes("AND account_id = ?")) {
          return db.test_participant.filter(
            (r) =>
              r.tenant_id === params[0] && r.plan_id === params[1] && r.account_id === params[2],
          ) as Row[];
        }
        return db.test_participant.filter(
          (r) => r.tenant_id === params[0] && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM visibility_expectation")) {
        return db.visibility_expectation.filter(
          (r) =>
            r.tenant_id === params[0] && r.plan_id === params[1] && r.participant_id === params[2],
        ) as Row[];
      }
      if (statement.includes("FROM test_cycle")) {
        return db.test_cycle.filter(
          (r) => r.tenant_id === params[0] && r.id === params[1],
        ) as Row[];
      }
      return [];
    },
    async execute(statement: string, params: SqlParam[] = []) {
      if (statement.startsWith("INSERT INTO test_run")) {
        db.test_run.push({
          id: params[0],
          tenant_id: params[1],
          cycle_id: params[2],
          participant_id: params[3],
          authenticated_account_id: params[4],
        });
      } else if (statement.startsWith("INSERT INTO test_result")) {
        db.test_result.push({ id: params[0] });
      } else if (statement.startsWith("INSERT INTO audit_event")) {
        db.audit_event.push({ id: params[0], actor_account_id: params[2] });
      }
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

  return { executor, db, planId, cycleId };
}

describe("Identity tampering defense across Forge resolvers", () => {
  it("ignores browser-supplied accountId/participantId/tenantId during runMyAccessTest and admin calls", async () => {
    const { executor, db, planId, cycleId } = makeTamperTestSql();
    const graphService = new TeamworkGraphService(
      {
        async executeAsCurrentUser() {
          return {
            ok: true,
            status: 200,
            statusText: "OK",
            async json() {
              return { data: { docs: [{ externalObjectId: "ext-shared" }] } };
            },
            async text() {
              return "";
            },
          };
        },
      },
      () => ({
        queryKey: "twg-v1",
        queryVersion: "1.0.0",
        requiredCanaryFields: ["id", "externalObjectId"],
        timeoutMs: 500,
        maxCheckpointAgeMs: 86_400_000,
      }),
    );

    const container = createAppContainer({
      sqlExecutor: executor,
      authContextService: new AuthContextService({ getAppContext: () => undefined }),
      teamworkGraphService: graphService,
      ensureMigrated: async () => undefined,
    });
    const handler = buildResolverDefinitions(container);

    // Engineering attempts to impersonate Finance via payload and context.
    const runRes = (await handler(
      {
        call: {
          functionKey: "runMyAccessTest",
          payload: {
            cycleId,
            accountId: "acc-finance",
            authenticatedAccountId: "acc-finance",
            participantId: "part-fin",
            tenantId: "tenant-other",
          },
        },
        context: {
          accountId: "acc-finance",
          cloudId: "spoofed-tenant",
        },
      },
      {
        installContext: "tenant-1",
        principal: { accountId: "acc-eng" },
      },
    )) as ResolverEnvelope<{ authenticatedUserLabel: string }>;

    expect(runRes.ok).toBe(true);
    if (runRes.ok) {
      expect(runRes.data.authenticatedUserLabel).toBe("Engineering (acc-eng)");
    }
    expect(db.test_run[0]?.authenticated_account_id).toBe("acc-eng");
    expect(db.test_run[0]?.participant_id).toBe("part-eng");
    expect(db.test_run[0]?.tenant_id).toBe("tenant-1");

    // Finance cannot spoof admin context to read audit history.
    const auditAttempt = (await handler(
      {
        call: { functionKey: "getAuditHistory", payload: { campaignId: planId } },
        context: { accountId: "acc-admin" },
      },
      {
        installContext: "tenant-1",
        principal: { accountId: "acc-finance" },
      },
    )) as ResolverEnvelope<unknown>;

    expect(auditAttempt.ok).toBe(false);
    if (!auditAttempt.ok) {
      expect(auditAttempt.error.code).toBe(ErrorCode.FORBIDDEN_ADMIN_ONLY);
    }

    // Admin cannot run a participant test unless they themselves are assigned as an active participant.
    const adminRunAttempt = (await handler(
      {
        call: { functionKey: "runMyAccessTest", payload: { cycleId, participantId: "part-fin" } },
        context: {},
      },
      {
        installContext: "tenant-1",
        principal: { accountId: "acc-admin" },
      },
    )) as ResolverEnvelope<unknown>;

    expect(adminRunAttempt.ok).toBe(false);
    if (!adminRunAttempt.ok) {
      expect(adminRunAttempt.error.code).toBe(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN);
    }
  });
});
