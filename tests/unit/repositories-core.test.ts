import { describe, expect, it } from "vitest";
import { CampaignStatus, CheckpointType } from "../../src/domain/enums";
import { CampaignRepository } from "../../src/repositories/campaign.repository";
import { CanaryRepository } from "../../src/repositories/canary.repository";
import { ParticipantRepository } from "../../src/repositories/participant.repository";
import { hashExternalObjectId, type SqlExecutor, type SqlParam } from "../../src/repositories/sql";

interface RecordedCall {
  statement: string;
  params: SqlParam[];
}

function makeRecordingExecutor(queryResponder?: (call: RecordedCall) => unknown[]): {
  executor: SqlExecutor;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const executor: SqlExecutor = {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      const call = { statement, params };
      calls.push(call);
      return (queryResponder ? queryResponder(call) : []) as Row[];
    },
    async execute(statement: string, params: SqlParam[] = []) {
      calls.push({ statement, params });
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
  return { executor, calls };
}

describe("Campaign, Canary, and Participant repositories", () => {
  it("CampaignRepository scopes all reads and writes to tenant_id using parameterized queries", async () => {
    const storedRows: Array<Record<string, unknown>> = [];
    const { executor, calls } = makeRecordingExecutor((call) => {
      if (call.statement.includes("WHERE tenant_id = ? AND id = ?")) {
        return storedRows.filter(
          (row) => row.tenant_id === call.params[0] && row.id === call.params[1],
        );
      }
      if (call.statement.includes("FROM test_plan")) {
        return storedRows.filter((row) => row.tenant_id === call.params[0]);
      }
      return [];
    });

    const repo = new CampaignRepository(executor);
    const created = await repo.create("tenant-a", {
      name: "Finance Knowledge Visibility",
      createdBy: "acc-admin",
      status: CampaignStatus.ACTIVE,
    });

    storedRows.push({
      id: created.id,
      tenant_id: created.tenantId,
      name: created.name,
      status: created.status,
      created_by: created.createdBy,
      created_at: "2026-12-11 10:00:00.000",
      updated_at: "2026-12-11 10:00:00.000",
    });

    expect(await repo.findById("tenant-a", created.id)).toMatchObject({
      id: created.id,
      tenantId: "tenant-a",
      name: "Finance Knowledge Visibility",
      status: "ACTIVE",
    });
    expect(await repo.findById("tenant-b", created.id)).toBeNull();

    for (const call of calls) {
      expect(call.statement).toContain("tenant_id");
      expect(call.statement).toContain("?");
    }
  });

  it("CanaryRepository hashes externalObjectId and scopes lookups to tenant and campaign", async () => {
    const { executor, calls } = makeRecordingExecutor((call) => {
      if (call.statement.includes("FROM canary_document") && call.params[0] === "tenant-a") {
        return [
          {
            id: "can-1",
            tenant_id: "tenant-a",
            plan_id: "plan-1",
            provider: "sharepoint",
            external_object_id: "ext-finance-budget-001",
            label: "FY2027 Finance Budget Planning",
            source_url: null,
            active: 1,
            is_positive_control: 0,
            last_confirmed_index_at: "2026-12-11 11:00:00.000",
            checkpoint_type: "ADMIN_ATTESTED",
            checkpoint_actor_account_id: "acc-admin",
            created_at: "2026-12-11 10:00:00.000",
            updated_at: "2026-12-11 11:00:00.000",
          },
        ];
      }
      return [];
    });

    const repo = new CanaryRepository(executor);
    const created = await repo.create("tenant-a", {
      planId: "plan-1",
      provider: "sharepoint",
      externalObjectId: "ext-finance-budget-001",
      label: "FY2027 Finance Budget Planning",
      checkpointType: CheckpointType.ADMIN_ATTESTED,
      checkpointActorAccountId: "acc-admin",
      lastConfirmedIndexAt: "2026-12-11T11:00:00.000Z",
    });

    expect(created.externalObjectId).toBe("ext-finance-budget-001");
    expect(calls[0]?.params).toContain(hashExternalObjectId("ext-finance-budget-001"));

    const found = await repo.findByExternalId(
      "tenant-a",
      "plan-1",
      "sharepoint",
      "ext-finance-budget-001",
    );
    expect(found?.active).toBe(true);
    expect(found?.checkpointActorAccountId).toBe("acc-admin");

    expect(
      await repo.findByExternalId("tenant-b", "plan-1", "sharepoint", "ext-finance-budget-001"),
    ).toBeNull();
  });

  it("ParticipantRepository maps active flags and prevents cross-campaign deactivation", async () => {
    const { executor } = makeRecordingExecutor((call) => {
      if (call.statement.includes("WHERE tenant_id = ? AND id = ?")) {
        if (call.params[0] === "tenant-a" && call.params[1] === "part-1") {
          return [
            {
              id: "part-1",
              tenant_id: "tenant-a",
              plan_id: "plan-1",
              account_id: "acc-fin",
              display_label: "Finance",
              role_label: "Finance tester",
              active: 1,
              created_at: "2026-12-11 10:00:00.000",
              updated_at: "2026-12-11 10:00:00.000",
            },
          ];
        }
      }
      return [];
    });

    const repo = new ParticipantRepository(executor);
    expect(await repo.setActive("tenant-a", "other-plan", "part-1", false)).toBeNull();
    const deactivated = await repo.setActive("tenant-a", "plan-1", "part-1", false);
    expect(deactivated?.active).toBe(false);
  });
});
