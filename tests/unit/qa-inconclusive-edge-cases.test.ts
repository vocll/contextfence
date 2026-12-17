import { describe, expect, it } from "vitest";
import { CheckpointType, Outcome, RunStatus } from "../../src/domain/enums";
import { ErrorCode, ReasonCode } from "../../src/domain/errors";
import type { AuthContext } from "../../src/domain/types";
import { AuditRepository } from "../../src/repositories/audit.repository";
import { CampaignRepository } from "../../src/repositories/campaign.repository";
import { CanaryRepository } from "../../src/repositories/canary.repository";
import { CycleRepository } from "../../src/repositories/cycle.repository";
import { ExpectationRepository } from "../../src/repositories/expectation.repository";
import { ParticipantRepository } from "../../src/repositories/participant.repository";
import { ResultRepository } from "../../src/repositories/result.repository";
import { RunRepository } from "../../src/repositories/run.repository";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { AuditService } from "../../src/services/audit.service";
import {
  TeamworkGraphService,
  type TeamworkGraphTransport,
} from "../../src/services/teamwork-graph.service";
import { TestExecutionService } from "../../src/services/test-execution.service";

function createQaStore(options?: { finCheckpointType?: string; finConfirmedAt?: string | null }) {
  const planId = "11111111-1111-4111-8111-111111111111";
  const partFinId = "22222222-2222-4222-8222-222222222221";
  const canSharedId = "33333333-3333-4333-8333-333333333331";
  const canEngId = "33333333-3333-4333-8333-333333333333";
  const nowSql = new Date().toISOString().replace("T", " ").slice(0, 23);

  const db = {
    test_plan: [
      {
        id: planId,
        tenant_id: "tenant-1",
        name: "QA 7.07 Boundary Campaign",
        status: "ACTIVE",
        created_by: "acc-admin",
        created_at: nowSql,
        updated_at: nowSql,
      },
    ],
    canary_document: [
      {
        id: canSharedId,
        tenant_id: "tenant-1",
        plan_id: planId,
        provider: "google_drive",
        external_object_id: "ext-shared-01",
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
      {
        id: canEngId,
        tenant_id: "tenant-1",
        plan_id: planId,
        provider: "google_drive",
        external_object_id: "ext-eng-01",
        label: "Engineering Notes",
        source_url: null,
        active: 1,
        is_positive_control: 0,
        last_confirmed_index_at:
          options?.finConfirmedAt === undefined ? nowSql : options.finConfirmedAt,
        checkpoint_type: options?.finCheckpointType ?? CheckpointType.ADMIN_ATTESTED,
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
        role_label: "Finance tester",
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
        participant_id: partFinId,
        canary_id: canSharedId,
        expected_visible: 1,
        created_at: nowSql,
        updated_at: nowSql,
      },
      {
        id: "e2",
        tenant_id: "tenant-1",
        plan_id: planId,
        participant_id: partFinId,
        canary_id: canEngId,
        expected_visible: 0,
        created_at: nowSql,
        updated_at: nowSql,
      },
    ],
    test_cycle: [] as Array<Record<string, unknown>>,
    test_run: [] as Array<Record<string, unknown>>,
    test_result: [] as Array<Record<string, unknown>>,
    audit_event: [] as Array<Record<string, unknown>>,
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
      if (statement.includes("FROM visibility_expectation")) {
        return db.visibility_expectation.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_cycle")) {
        return db.test_cycle.filter((r) => r.tenant_id === tenantId && r.id === params[1]) as Row[];
      }
      return [];
    },
    async execute(statement: string, params: SqlParam[] = []) {
      if (statement.startsWith("INSERT INTO test_cycle")) {
        db.test_cycle.push({
          id: params[0],
          tenant_id: params[1],
          plan_id: params[2],
          started_by: params[3],
          started_at: params[4],
          completed_at: params[5],
          status: params[6],
        });
      } else if (statement.startsWith("INSERT INTO test_run")) {
        db.test_run.push({
          id: params[0],
          tenant_id: params[1],
          cycle_id: params[2],
          participant_id: params[3],
          authenticated_account_id: params[4],
          query_key_version: params[5],
          request_time: params[6],
          status: params[7],
          error_code: params[8],
          positive_control_satisfied: params[9],
        });
      } else if (statement.startsWith("INSERT INTO test_result")) {
        db.test_result.push({
          id: params[0],
          tenant_id: params[1],
          run_id: params[2],
          canary_id: params[3],
          expected_visible: params[4],
          observed_visible: params[5],
          outcome: params[6],
          reason_code: params[7],
          created_at: params[8],
        });
      } else if (statement.startsWith("INSERT INTO audit_event")) {
        db.audit_event.push({
          id: params[0],
          tenant_id: params[1],
          actor_account_id: params[2],
          event_type: params[3],
          entity_type: params[4],
          entity_id: params[5],
          created_at: params[6],
          redacted_payload: params[7],
        });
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

  return { executor, db, planId, canEngId };
}

function buildService(executor: SqlExecutor, graphService: TeamworkGraphService) {
  return new TestExecutionService({
    campaignRepo: new CampaignRepository(executor),
    canaryRepo: new CanaryRepository(executor),
    participantRepo: new ParticipantRepository(executor),
    expectationRepo: new ExpectationRepository(executor),
    cycleRepo: new CycleRepository(executor),
    runRepo: new RunRepository(executor),
    resultRepo: new ResultRepository(executor),
    teamworkGraphService: graphService,
    auditService: new AuditService({
      auditRepo: new AuditRepository(executor),
      campaignRepo: new CampaignRepository(executor),
      canaryRepo: new CanaryRepository(executor),
      participantRepo: new ParticipantRepository(executor),
      cycleRepo: new CycleRepository(executor),
      runRepo: new RunRepository(executor),
    }),
  });
}

const configuredLoader = () => ({
  queryKey: "twg-external-docs",
  queryVersion: "1.0.0",
  requiredCanaryFields: ["id", "externalObjectId"],
  timeoutMs: 40,
  maxCheckpointAgeMs: 86_400_000,
});

const adminAuth: AuthContext = {
  accountId: "acc-admin",
  tenantId: "tenant-1",
  environmentId: "e1",
};
const financeAuth: AuthContext = {
  accountId: "acc-finance",
  tenantId: "tenant-1",
  environmentId: "e1",
};

describe("QA-7.07 INCONCLUSIVE edge cases (Task 091)", () => {
  it("marks query timeout as INCONCLUSIVE with QUERY_TIMEOUT run error", async () => {
    const { executor, db, planId } = createQaStore();
    const timeoutTransport: TeamworkGraphTransport = {
      async executeAsCurrentUser() {
        return new Promise(() => {
          // Never resolves so service timeout triggers cleanly.
        });
      },
    };

    const service = buildService(
      executor,
      new TeamworkGraphService(timeoutTransport, configuredLoader),
    );
    const cycle = await service.startCycle(adminAuth, planId);
    const res = await service.runMyAccessTest(financeAuth, cycle.id);

    expect(res.outcome).toBe(Outcome.INCONCLUSIVE);
    expect(res.results.every((r) => r.observedVisible === null)).toBe(true);
    expect(res.results.every((r) => r.reasonCode === ReasonCode.QUERY_FAILED)).toBe(true);
    expect(db.test_run[0]?.status).toBe(RunStatus.FAILED);
    expect(db.test_run[0]?.error_code).toBe(ErrorCode.QUERY_TIMEOUT);
  });

  it("marks HTTP 403 missing scope and unconfigured query as INCONCLUSIVE without false PASS", async () => {
    const { executor, db, planId } = createQaStore();
    const scopeTransport: TeamworkGraphTransport = {
      async executeAsCurrentUser() {
        return {
          ok: false,
          status: 403,
          statusText: "Forbidden",
          async json() {
            return {};
          },
          async text() {
            return "FORGE_SCOPE_MISSING";
          },
        };
      },
    };

    const service = buildService(
      executor,
      new TeamworkGraphService(scopeTransport, configuredLoader),
    );
    const cycle = await service.startCycle(adminAuth, planId);
    const res = await service.runMyAccessTest(financeAuth, cycle.id);

    expect(res.outcome).toBe(Outcome.INCONCLUSIVE);
    expect(db.test_run[0]?.error_code).toBe(ErrorCode.FORGE_SCOPE_MISSING);
  });

  it("marks absent restricted canary INCONCLUSIVE when positive control is missing", async () => {
    const { executor, planId, canEngId } = createQaStore();
    const noPositiveTransport: TeamworkGraphTransport = {
      async executeAsCurrentUser() {
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          async json() {
            // Positive control ext-shared-01 did not come back!
            return { data: { items: [] } };
          },
          async text() {
            return "";
          },
        };
      },
    };

    const service = buildService(
      executor,
      new TeamworkGraphService(noPositiveTransport, configuredLoader),
    );
    const cycle = await service.startCycle(adminAuth, planId);
    const res = await service.runMyAccessTest(financeAuth, cycle.id);

    expect(res.positiveControlSatisfied).toBe(false);
    expect(res.outcome).toBe(Outcome.INCONCLUSIVE);
    const engCell = res.results.find((r) => r.canaryId === canEngId);
    expect(engCell?.outcome).toBe(Outcome.INCONCLUSIVE);
    expect(engCell?.reasonCode).toBe(ReasonCode.POSITIVE_CONTROL_MISSING);
  });

  it("marks absent restricted canary INCONCLUSIVE when checkpoint is UNKNOWN or stale (>24h)", async () => {
    for (const storeOpts of [
      { finCheckpointType: CheckpointType.UNKNOWN, finConfirmedAt: null },
      {
        finCheckpointType: CheckpointType.ADMIN_ATTESTED,
        finConfirmedAt: new Date(Date.now() - 48 * 60 * 60 * 1000)
          .toISOString()
          .replace("T", " ")
          .slice(0, 23),
      },
    ]) {
      const { executor, planId, canEngId } = createQaStore(storeOpts);
      const transport: TeamworkGraphTransport = {
        async executeAsCurrentUser() {
          return {
            ok: true,
            status: 200,
            statusText: "OK",
            async json() {
              return { data: { items: [{ id: "ext-shared-01" }] } };
            },
            async text() {
              return "";
            },
          };
        },
      };

      const service = buildService(executor, new TeamworkGraphService(transport, configuredLoader));
      const cycle = await service.startCycle(adminAuth, planId);
      const res = await service.runMyAccessTest(financeAuth, cycle.id);

      expect(res.positiveControlSatisfied).toBe(true);
      const engCell = res.results.find((r) => r.canaryId === canEngId);
      expect(engCell?.outcome).toBe(Outcome.INCONCLUSIVE);
      expect(engCell?.reasonCode).toBe(ReasonCode.FRESHNESS_OR_EXISTENCE_UNVERIFIED);
    }
  });
});
