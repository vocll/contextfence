import { describe, expect, it } from "vitest";
import { CheckpointType, CycleStatus, Outcome, RunStatus } from "../../src/domain/enums";
import { ContextFenceError, ErrorCode, ReasonCode } from "../../src/domain/errors";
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

function createTestStore() {
  const planId = "11111111-1111-4111-8111-111111111111";
  const partFinId = "22222222-2222-4222-8222-222222222221";
  const partEngId = "22222222-2222-4222-8222-222222222222";
  const canSharedId = "33333333-3333-4333-8333-333333333331";
  const canFinId = "33333333-3333-4333-8333-333333333332";
  const canEngId = "33333333-3333-4333-8333-333333333333";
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
        id: canSharedId,
        tenant_id: "tenant-1",
        plan_id: planId,
        provider: "sharepoint",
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
        id: canFinId,
        tenant_id: "tenant-1",
        plan_id: planId,
        provider: "sharepoint",
        external_object_id: "ext-fin-01",
        label: "FY2027 Finance Budget Planning",
        source_url: null,
        active: 1,
        is_positive_control: 0,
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
        provider: "sharepoint",
        external_object_id: "ext-eng-01",
        label: "Engineering Architecture Notes",
        source_url: null,
        active: 1,
        is_positive_control: 0,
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
        role_label: "Finance tester",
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
        canary_id: canFinId,
        expected_visible: 1,
        created_at: nowSql,
        updated_at: nowSql,
      },
      {
        id: "e3",
        tenant_id: "tenant-1",
        plan_id: planId,
        participant_id: partFinId,
        canary_id: canEngId,
        expected_visible: 0,
        created_at: nowSql,
        updated_at: nowSql,
      },
      {
        id: "e4",
        tenant_id: "tenant-1",
        plan_id: planId,
        participant_id: partEngId,
        canary_id: canSharedId,
        expected_visible: 1,
        created_at: nowSql,
        updated_at: nowSql,
      },
      {
        id: "e5",
        tenant_id: "tenant-1",
        plan_id: planId,
        participant_id: partEngId,
        canary_id: canFinId,
        expected_visible: 0,
        created_at: nowSql,
        updated_at: nowSql,
      },
      {
        id: "e6",
        tenant_id: "tenant-1",
        plan_id: planId,
        participant_id: partEngId,
        canary_id: canEngId,
        expected_visible: 1,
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
          (r) => r.tenant_id === params[0] && r.plan_id === params[1] && r.active === 1,
        ) as Row[];
      }
      if (statement.includes("FROM visibility_expectation")) {
        if (statement.includes("AND participant_id = ?")) {
          return db.visibility_expectation.filter(
            (r) =>
              r.tenant_id === params[0] &&
              r.plan_id === params[1] &&
              r.participant_id === params[2],
          ) as Row[];
        }
        return db.visibility_expectation.filter(
          (r) => r.tenant_id === params[0] && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_cycle")) {
        return db.test_cycle.filter(
          (r) => r.tenant_id === params[0] && r.id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_run")) {
        return db.test_run.filter(
          (r) => r.tenant_id === params[0] && r.cycle_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_result")) {
        return db.test_result.filter(
          (r) => r.tenant_id === params[0] && r.run_id === params[1],
        ) as Row[];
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
      } else if (statement.startsWith("UPDATE test_cycle")) {
        const row = db.test_cycle.find(
          (r) => r.tenant_id === params[2] && r.plan_id === params[3] && r.id === params[4],
        );
        if (row) {
          row.status = params[0];
          row.completed_at = params[1];
        }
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

  return { executor, db, planId };
}

function makeGraphServiceForUser(visibleIdsByCaller: () => string[]): TeamworkGraphService {
  const transport: TeamworkGraphTransport = {
    async executeAsCurrentUser() {
      const ids = visibleIdsByCaller();
      return {
        ok: true,
        status: 200,
        statusText: "OK",
        async json() {
          return {
            data: {
              documents: ids.map((id) => ({ externalObjectId: id })),
            },
          };
        },
        async text() {
          return "";
        },
      };
    },
  };

  return new TeamworkGraphService(transport, () => ({
    queryKey: "twg-external-docs",
    queryVersion: "1.0.0",
    requiredCanaryFields: ["id", "externalObjectId"],
    timeoutMs: 500,
    maxCheckpointAgeMs: 86_400_000,
  }));
}

const adminAuth: AuthContext = {
  accountId: "acc-admin",
  tenantId: "tenant-1",
  environmentId: "env-1",
};
const financeAuth: AuthContext = {
  accountId: "acc-finance",
  tenantId: "tenant-1",
  environmentId: "env-1",
};
const engAuth: AuthContext = { accountId: "acc-eng", tenantId: "tenant-1", environmentId: "env-1" };
const outsiderAuth: AuthContext = {
  accountId: "acc-outsider",
  tenantId: "tenant-1",
  environmentId: "env-1",
};

describe("TestExecutionService", () => {
  it("executes Finance baseline PASS, detects Engineering unexpected access FAIL, and finalizes cycle", async () => {
    const { executor, db, planId } = createTestStore();
    let currentVisible: string[] = [];

    const service = new TestExecutionService({
      campaignRepo: new CampaignRepository(executor),
      canaryRepo: new CanaryRepository(executor),
      participantRepo: new ParticipantRepository(executor),
      expectationRepo: new ExpectationRepository(executor),
      cycleRepo: new CycleRepository(executor),
      runRepo: new RunRepository(executor),
      resultRepo: new ResultRepository(executor),
      teamworkGraphService: makeGraphServiceForUser(() => currentVisible),
      auditService: new AuditService({
        auditRepo: new AuditRepository(executor),
        campaignRepo: new CampaignRepository(executor),
        canaryRepo: new CanaryRepository(executor),
        participantRepo: new ParticipantRepository(executor),
        cycleRepo: new CycleRepository(executor),
        runRepo: new RunRepository(executor),
      }),
    });

    const cycle = await service.startCycle(adminAuth, planId);
    expect(cycle.status).toBe(CycleStatus.RUNNING);

    // Finance baseline: sees shared + finance canary only.
    currentVisible = ["ext-shared-01", "ext-fin-01"];
    const finRun = await service.runMyAccessTest(financeAuth, cycle.id);
    expect(finRun.outcome).toBe(Outcome.PASS);
    expect(finRun.positiveControlSatisfied).toBe(true);
    expect(finRun.authenticatedUserLabel).toContain("acc-finance");

    // Partial cycle before Engineering runs.
    const partial = await service.finalizeCycle(adminAuth, cycle.id);
    expect(partial.status).toBe(CycleStatus.PARTIAL);

    // Engineering post-ACL-change: unexpectedly sees Finance canary!
    currentVisible = ["ext-shared-01", "ext-fin-01", "ext-eng-01"];
    const engRun = await service.runMyAccessTest(engAuth, cycle.id);
    expect(engRun.outcome).toBe(Outcome.FAIL);
    const finDocForEng = engRun.results.find((r) => r.label === "FY2027 Finance Budget Planning");
    expect(finDocForEng?.outcome).toBe(Outcome.FAIL);
    expect(finDocForEng?.reasonCode).toBe(ReasonCode.UNEXPECTED_DOCUMENT_ACCESS);

    const completed = await service.finalizeCycle(adminAuth, cycle.id);
    expect(completed.status).toBe(CycleStatus.COMPLETED);
    expect(completed.latestOutcome).toBe(Outcome.FAIL);
    expect(db.test_run).toHaveLength(2);
    expect(db.test_result).toHaveLength(6);

    // Unassigned user cannot run a test.
    await expect(service.runMyAccessTest(outsiderAuth, cycle.id)).rejects.toThrowError(
      new ContextFenceError(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN),
    );
  });

  it("records null observedVisible and INCONCLUSIVE when Teamwork Graph query fails", async () => {
    const { executor, db, planId } = createTestStore();
    const failingGraph = new TeamworkGraphService(
      {
        async executeAsCurrentUser() {
          return {
            ok: true,
            status: 200,
            statusText: "OK",
            async json() {
              return { errors: [{ message: "Graph failure" }] };
            },
            async text() {
              return "";
            },
          };
        },
      },
      () => ({
        queryKey: "twg-external-docs",
        queryVersion: "1.0.0",
        requiredCanaryFields: ["id", "externalObjectId"],
        timeoutMs: 500,
        maxCheckpointAgeMs: 86_400_000,
      }),
    );

    const service = new TestExecutionService({
      campaignRepo: new CampaignRepository(executor),
      canaryRepo: new CanaryRepository(executor),
      participantRepo: new ParticipantRepository(executor),
      expectationRepo: new ExpectationRepository(executor),
      cycleRepo: new CycleRepository(executor),
      runRepo: new RunRepository(executor),
      resultRepo: new ResultRepository(executor),
      teamworkGraphService: failingGraph,
      auditService: new AuditService({
        auditRepo: new AuditRepository(executor),
        campaignRepo: new CampaignRepository(executor),
        canaryRepo: new CanaryRepository(executor),
        participantRepo: new ParticipantRepository(executor),
        cycleRepo: new CycleRepository(executor),
        runRepo: new RunRepository(executor),
      }),
    });

    const cycle = await service.startCycle(adminAuth, planId);
    const run = await service.runMyAccessTest(financeAuth, cycle.id);
    expect(run.outcome).toBe(Outcome.INCONCLUSIVE);
    expect(run.positiveControlSatisfied).toBe(false);
    expect(run.results.every((r) => r.observedVisible === null)).toBe(true);
    expect(run.results.every((r) => r.reasonCode === ReasonCode.QUERY_FAILED)).toBe(true);
    expect(db.test_run[0]?.status).toBe(RunStatus.FAILED);
  });
});
