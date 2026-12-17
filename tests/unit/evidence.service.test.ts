import { describe, expect, it } from "vitest";
import { CheckpointType, CycleStatus, Outcome, RunStatus } from "../../src/domain/enums";
import { ContextFenceError, ErrorCode } from "../../src/domain/errors";
import type { AuthContext } from "../../src/domain/types";
import { CampaignRepository } from "../../src/repositories/campaign.repository";
import { CanaryRepository } from "../../src/repositories/canary.repository";
import { CycleRepository } from "../../src/repositories/cycle.repository";
import { ParticipantRepository } from "../../src/repositories/participant.repository";
import { ResultRepository } from "../../src/repositories/result.repository";
import { RunRepository } from "../../src/repositories/run.repository";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { EvidenceService } from "../../src/services/evidence.service";

const planId = "11111111-1111-4111-8111-111111111111";
const cycleId = "44444444-4444-4444-8444-444444444441";
const runFinId = "55555555-5555-4555-8555-555555555551";
const runEngId = "55555555-5555-4555-8555-555555555552";

function makeEvidenceExecutor(): SqlExecutor {
  const nowSql = "2026-12-11 10:00:00.000";
  const plans = [
    {
      id: planId,
      tenant_id: "tenant-1",
      name: "Finance Knowledge Visibility",
      status: "ACTIVE",
      created_by: "acc-admin",
      created_at: nowSql,
      updated_at: nowSql,
    },
  ];
  const participants = [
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
  ];
  const canaries = [
    {
      id: "can-fin",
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
  ];
  const cycles = [
    {
      id: cycleId,
      tenant_id: "tenant-1",
      plan_id: planId,
      started_by: "acc-admin",
      started_at: nowSql,
      completed_at: nowSql,
      status: CycleStatus.COMPLETED,
    },
  ];
  const runs = [
    {
      id: runFinId,
      tenant_id: "tenant-1",
      cycle_id: cycleId,
      participant_id: "part-fin",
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
      participant_id: "part-eng",
      authenticated_account_id: "acc-eng",
      query_key_version: "twg-v1",
      request_time: nowSql,
      status: RunStatus.COMPLETED,
      error_code: null,
      positive_control_satisfied: 1,
    },
  ];
  const results = [
    {
      id: "res-1",
      tenant_id: "tenant-1",
      run_id: runFinId,
      canary_id: "can-fin",
      expected_visible: 1,
      observed_visible: 1,
      outcome: Outcome.PASS,
      reason_code: "EXPECTED_VISIBILITY_MATCH",
      created_at: nowSql,
    },
    {
      id: "res-2",
      tenant_id: "tenant-1",
      run_id: runEngId,
      canary_id: "can-fin",
      expected_visible: 0,
      observed_visible: 1,
      outcome: Outcome.FAIL,
      reason_code: "UNEXPECTED_DOCUMENT_ACCESS",
      created_at: nowSql,
    },
  ];

  return {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      if (statement.includes("FROM test_plan")) {
        return plans.filter((r) => r.tenant_id === params[0] && r.id === params[1]) as Row[];
      }
      if (statement.includes("FROM test_cycle")) {
        return cycles.filter((r) => r.tenant_id === params[0] && r.id === params[1]) as Row[];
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

describe("EvidenceService", () => {
  it("allows admin to see all cycle runs while restricting participants to their own run evidence", async () => {
    const executor = makeEvidenceExecutor();
    const service = new EvidenceService({
      campaignRepo: new CampaignRepository(executor),
      canaryRepo: new CanaryRepository(executor),
      participantRepo: new ParticipantRepository(executor),
      cycleRepo: new CycleRepository(executor),
      runRepo: new RunRepository(executor),
      resultRepo: new ResultRepository(executor),
    });

    const adminCycle = await service.getCycleResults(adminAuth, cycleId);
    expect(adminCycle.runs).toHaveLength(2);
    expect(adminCycle.cycle.latestOutcome).toBe(Outcome.FAIL);

    const financeCycle = await service.getCycleResults(financeAuth, cycleId);
    expect(financeCycle.runs).toHaveLength(1);
    expect(financeCycle.runs[0]?.runId).toBe(runFinId);

    const ownEvidence = await service.getRunEvidence(financeAuth, runFinId);
    expect(ownEvidence.participantLabel).toBe("Finance");

    await expect(service.getRunEvidence(financeAuth, runEngId)).rejects.toThrowError(
      ContextFenceError,
    );
    await expect(
      service.getRunEvidence(
        { accountId: "acc-admin", tenantId: "other-tenant", environmentId: "env-1" },
        runFinId,
      ),
    ).rejects.toThrowError(new ContextFenceError(ErrorCode.RUN_NOT_FOUND));
  });
});
