import { describe, expect, it } from "vitest";
import { CheckpointType, CycleStatus, Outcome, RunStatus } from "../../src/domain/enums";
import { ErrorCode } from "../../src/domain/errors";
import type { AuthContext } from "../../src/domain/types";
import { CampaignRepository } from "../../src/repositories/campaign.repository";
import { CanaryRepository } from "../../src/repositories/canary.repository";
import { CycleRepository } from "../../src/repositories/cycle.repository";
import { ParticipantRepository } from "../../src/repositories/participant.repository";
import { ResultRepository } from "../../src/repositories/result.repository";
import { RunRepository } from "../../src/repositories/run.repository";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { RegressionService } from "../../src/services/regression.service";

const plan1Id = "11111111-1111-4111-8111-111111111111";
const plan2Id = "11111111-1111-4111-8111-111111111112";
const cycle1Id = "44444444-4444-4444-8444-444444444441";
const cycle2Id = "44444444-4444-4444-8444-444444444442";
const cycleOtherPlanId = "44444444-4444-4444-8444-444444444443";
const runBaselineId = "55555555-5555-4555-8555-555555555551";
const runPostAclId = "55555555-5555-4555-8555-555555555552";
const runOtherPlanId = "55555555-5555-4555-8555-555555555553";

function makeRegressionExecutor(): SqlExecutor {
  const nowSql = "2026-12-11 10:00:00.000";
  const laterSql = "2026-12-11 12:00:00.000";

  const plans = [
    {
      id: plan1Id,
      tenant_id: "tenant-1",
      name: "Finance Knowledge Visibility",
      status: "ACTIVE",
      created_by: "acc-admin",
      created_at: nowSql,
      updated_at: nowSql,
    },
    {
      id: plan2Id,
      tenant_id: "tenant-1",
      name: "Other Campaign",
      status: "ACTIVE",
      created_by: "acc-admin",
      created_at: nowSql,
      updated_at: nowSql,
    },
  ];
  const participants = [
    {
      id: "part-eng",
      tenant_id: "tenant-1",
      plan_id: plan1Id,
      account_id: "acc-eng",
      display_label: "Engineering",
      role_label: "Engineering tester",
      active: 1,
      created_at: nowSql,
      updated_at: nowSql,
    },
  ];
  const canaries = [
    {
      id: "can-shared",
      tenant_id: "tenant-1",
      plan_id: plan1Id,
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
    {
      id: "can-fin",
      tenant_id: "tenant-1",
      plan_id: plan1Id,
      provider: "sharepoint",
      external_object_id: "ext-fin",
      label: "FY2027 Finance Budget Planning",
      source_url: null,
      active: 1,
      is_positive_control: 0,
      last_confirmed_index_at: laterSql,
      checkpoint_type: CheckpointType.ADMIN_ATTESTED,
      checkpoint_actor_account_id: "acc-admin",
      created_at: nowSql,
      updated_at: laterSql,
    },
  ];
  const cycles = [
    {
      id: cycle1Id,
      tenant_id: "tenant-1",
      plan_id: plan1Id,
      started_by: "acc-admin",
      started_at: nowSql,
      completed_at: nowSql,
      status: CycleStatus.COMPLETED,
    },
    {
      id: cycle2Id,
      tenant_id: "tenant-1",
      plan_id: plan1Id,
      started_by: "acc-admin",
      started_at: laterSql,
      completed_at: laterSql,
      status: CycleStatus.COMPLETED,
    },
    {
      id: cycleOtherPlanId,
      tenant_id: "tenant-1",
      plan_id: plan2Id,
      started_by: "acc-admin",
      started_at: laterSql,
      completed_at: laterSql,
      status: CycleStatus.COMPLETED,
    },
  ];
  const runs = [
    {
      id: runBaselineId,
      tenant_id: "tenant-1",
      cycle_id: cycle1Id,
      participant_id: "part-eng",
      authenticated_account_id: "acc-eng",
      query_key_version: "twg-v1",
      request_time: nowSql,
      status: RunStatus.COMPLETED,
      error_code: null,
      positive_control_satisfied: 1,
    },
    {
      id: runPostAclId,
      tenant_id: "tenant-1",
      cycle_id: cycle2Id,
      participant_id: "part-eng",
      authenticated_account_id: "acc-eng",
      query_key_version: "twg-v1",
      request_time: laterSql,
      status: RunStatus.COMPLETED,
      error_code: null,
      positive_control_satisfied: 1,
    },
    {
      id: runOtherPlanId,
      tenant_id: "tenant-1",
      cycle_id: cycleOtherPlanId,
      participant_id: "part-other",
      authenticated_account_id: "acc-eng",
      query_key_version: "twg-v1",
      request_time: laterSql,
      status: RunStatus.COMPLETED,
      error_code: null,
      positive_control_satisfied: 1,
    },
  ];
  const results = [
    {
      id: "r1",
      tenant_id: "tenant-1",
      run_id: runBaselineId,
      canary_id: "can-shared",
      expected_visible: 1,
      observed_visible: 1,
      outcome: Outcome.PASS,
      reason_code: "EXPECTED_VISIBILITY_MATCH",
      created_at: nowSql,
    },
    {
      id: "r2",
      tenant_id: "tenant-1",
      run_id: runBaselineId,
      canary_id: "can-fin",
      expected_visible: 0,
      observed_visible: 0,
      outcome: Outcome.PASS,
      reason_code: "EXPECTED_VISIBILITY_MATCH",
      created_at: nowSql,
    },
    {
      id: "r3",
      tenant_id: "tenant-1",
      run_id: runPostAclId,
      canary_id: "can-shared",
      expected_visible: 1,
      observed_visible: 1,
      outcome: Outcome.PASS,
      reason_code: "EXPECTED_VISIBILITY_MATCH",
      created_at: laterSql,
    },
    {
      id: "r4",
      tenant_id: "tenant-1",
      run_id: runPostAclId,
      canary_id: "can-fin",
      expected_visible: 0,
      observed_visible: 1,
      outcome: Outcome.FAIL,
      reason_code: "UNEXPECTED_DOCUMENT_ACCESS",
      created_at: laterSql,
    },
  ];

  return {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      if (statement.includes("FROM test_plan")) {
        return plans.filter((r) => r.tenant_id === params[0] && r.id === params[1]) as Row[];
      }
      if (statement.includes("FROM test_cycle")) {
        if (statement.includes("AND id = ?")) {
          return cycles.filter((r) => r.tenant_id === params[0] && r.id === params[1]) as Row[];
        }
        return cycles.filter((r) => r.tenant_id === params[0] && r.plan_id === params[1]) as Row[];
      }
      if (statement.includes("FROM test_participant")) {
        if (statement.includes("AND account_id = ?")) {
          return participants.filter(
            (r) =>
              r.tenant_id === params[0] && r.plan_id === params[1] && r.account_id === params[2],
          ) as Row[];
        }
        return participants.filter(
          (r) => r.tenant_id === params[0] && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM canary_document")) {
        return canaries.filter(
          (r) => r.tenant_id === params[0] && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_run")) {
        if (statement.includes("AND id = ?")) {
          return runs.filter((r) => r.tenant_id === params[0] && r.id === params[1]) as Row[];
        }
        return runs.filter((r) => r.tenant_id === params[0] && r.cycle_id === params[1]) as Row[];
      }
      if (statement.includes("FROM test_result")) {
        return results.filter((r) => r.tenant_id === params[0] && r.run_id === params[1]) as Row[];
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
}

const engAuth: AuthContext = { accountId: "acc-eng", tenantId: "tenant-1", environmentId: "env-1" };

describe("RegressionService", () => {
  it("lists genuine cycles and highlights changed canary visibility between baseline and post-change runs", async () => {
    const executor = makeRegressionExecutor();
    const service = new RegressionService({
      campaignRepo: new CampaignRepository(executor),
      canaryRepo: new CanaryRepository(executor),
      participantRepo: new ParticipantRepository(executor),
      cycleRepo: new CycleRepository(executor),
      runRepo: new RunRepository(executor),
      resultRepo: new ResultRepository(executor),
    });

    const cycles = await service.listCycles(engAuth, plan1Id);
    expect(cycles).toHaveLength(2);

    const diff = await service.compareRuns(engAuth, {
      earlierRunId: runBaselineId,
      laterRunId: runPostAclId,
    });
    expect(diff.diffs).toHaveLength(2);

    const sharedDiff = diff.diffs.find((d) => d.canaryId === "can-shared");
    const financeDiff = diff.diffs.find((d) => d.canaryId === "can-fin");
    expect(sharedDiff?.changed).toBe(false);
    expect(financeDiff).toMatchObject({
      changed: true,
      earlierObservedVisible: false,
      laterObservedVisible: true,
      earlierOutcome: Outcome.PASS,
      laterOutcome: Outcome.FAIL,
      laterReasonCode: "UNEXPECTED_DOCUMENT_ACCESS",
    });

    // Reject comparing runs across different campaigns.
    await expect(
      service.compareRuns(engAuth, {
        earlierRunId: runBaselineId,
        laterRunId: runOtherPlanId,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.TENANT_SCOPE_VIOLATION,
    });
  });
});
