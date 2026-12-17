import { describe, expect, it } from "vitest";
import { Outcome, RunStatus } from "../../src/domain/enums";
import { ErrorCode } from "../../src/domain/errors";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { buildResolverDefinitions } from "../../src/resolvers";
import { createAppContainer, type ResolverEnvelope } from "../../src/resolvers/shared";
import { AuthContextService } from "../../src/services/auth-context.service";
import { TeamworkGraphService } from "../../src/services/teamwork-graph.service";

function makeFullInMemoryExecutor() {
  const db = {
    test_plan: [] as Array<Record<string, unknown>>,
    canary_document: [] as Array<Record<string, unknown>>,
    test_participant: [] as Array<Record<string, unknown>>,
    visibility_expectation: [] as Array<Record<string, unknown>>,
    test_cycle: [] as Array<Record<string, unknown>>,
    test_run: [] as Array<Record<string, unknown>>,
    test_result: [] as Array<Record<string, unknown>>,
    audit_event: [] as Array<Record<string, unknown>>,
  };

  const executor: SqlExecutor = {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      const tenantId = params[0];
      if (statement.includes("FROM test_plan")) {
        if (statement.includes("AND id = ?")) {
          return db.test_plan.filter(
            (r) => r.tenant_id === tenantId && r.id === params[1],
          ) as Row[];
        }
        if (statement.includes("AND name = ?")) {
          return db.test_plan.filter(
            (r) => r.tenant_id === tenantId && r.name === params[1],
          ) as Row[];
        }
        return db.test_plan.filter((r) => r.tenant_id === tenantId) as Row[];
      }
      if (statement.includes("FROM canary_document")) {
        if (statement.includes("AND external_object_id_hash = ?")) {
          return db.canary_document.filter(
            (r) =>
              r.tenant_id === tenantId &&
              r.plan_id === params[1] &&
              r.provider === params[2] &&
              r.external_object_id_hash === params[3],
          ) as Row[];
        }
        if (statement.includes("WHERE tenant_id = ? AND id = ?")) {
          return db.canary_document.filter(
            (r) => r.tenant_id === tenantId && r.id === params[1],
          ) as Row[];
        }
        if (statement.includes("AND active = 1")) {
          return db.canary_document.filter(
            (r) => r.tenant_id === tenantId && r.plan_id === params[1] && r.active === 1,
          ) as Row[];
        }
        return db.canary_document.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_participant")) {
        if (statement.includes("DISTINCT plan_id")) {
          return db.test_participant
            .filter((r) => r.tenant_id === tenantId && r.account_id === params[1] && r.active === 1)
            .map((r) => ({ plan_id: r.plan_id })) as Row[];
        }
        if (statement.includes("AND account_id = ?")) {
          return db.test_participant.filter(
            (r) =>
              r.tenant_id === tenantId && r.plan_id === params[1] && r.account_id === params[2],
          ) as Row[];
        }
        if (statement.includes("WHERE tenant_id = ? AND id = ?")) {
          return db.test_participant.filter(
            (r) => r.tenant_id === tenantId && r.id === params[1],
          ) as Row[];
        }
        if (statement.includes("AND active = 1")) {
          return db.test_participant.filter(
            (r) => r.tenant_id === tenantId && r.plan_id === params[1] && r.active === 1,
          ) as Row[];
        }
        return db.test_participant.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM visibility_expectation")) {
        if (statement.includes("AND participant_id = ?")) {
          return db.visibility_expectation.filter(
            (r) =>
              r.tenant_id === tenantId && r.plan_id === params[1] && r.participant_id === params[2],
          ) as Row[];
        }
        return db.visibility_expectation.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_cycle")) {
        if (statement.includes("AND id = ?")) {
          return db.test_cycle.filter(
            (r) => r.tenant_id === tenantId && r.id === params[1],
          ) as Row[];
        }
        return db.test_cycle.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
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
      if (statement.includes("FROM audit_event")) {
        return db.audit_event.filter((r) => r.tenant_id === tenantId) as Row[];
      }
      return [];
    },
    async execute(statement: string, params: SqlParam[] = []) {
      if (statement.startsWith("INSERT INTO test_plan")) {
        db.test_plan.push({
          id: params[0],
          tenant_id: params[1],
          name: params[2],
          status: params[3],
          created_by: params[4],
          created_at: params[5],
          updated_at: params[6],
        });
      } else if (statement.startsWith("UPDATE test_plan")) {
        const id = params[params.length - 1];
        const tenantId = params[params.length - 2];
        const row = db.test_plan.find((r) => r.tenant_id === tenantId && r.id === id);
        if (row && statement.includes("status = ?")) {
          row.status = params[statement.includes("name = ?") ? 1 : 0];
        }
      } else if (statement.startsWith("INSERT INTO canary_document")) {
        db.canary_document.push({
          id: params[0],
          tenant_id: params[1],
          plan_id: params[2],
          provider: params[3],
          external_object_id: params[4],
          external_object_id_hash: params[5],
          label: params[6],
          source_url: params[7],
          active: params[8],
          is_positive_control: params[9],
          last_confirmed_index_at: params[10],
          checkpoint_type: params[11],
          checkpoint_actor_account_id: params[12],
          created_at: params[13],
          updated_at: params[14],
        });
      } else if (statement.startsWith("INSERT INTO test_participant")) {
        db.test_participant.push({
          id: params[0],
          tenant_id: params[1],
          plan_id: params[2],
          account_id: params[3],
          display_label: params[4],
          role_label: params[5],
          active: params[6],
          created_at: params[7],
          updated_at: params[8],
        });
      } else if (statement.startsWith("INSERT INTO visibility_expectation")) {
        db.visibility_expectation.push({
          id: params[0],
          tenant_id: params[1],
          plan_id: params[2],
          participant_id: params[3],
          canary_id: params[4],
          expected_visible: params[5],
          created_at: params[6],
          updated_at: params[7],
        });
      } else if (statement.startsWith("INSERT INTO test_cycle")) {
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

  return { executor, db };
}

describe("End-to-end tenant isolation and unconfigured query safety", () => {
  it("isolates campaigns, canaries, cycles, runs, and audit history strictly per tenant", async () => {
    const { executor, db } = makeFullInMemoryExecutor();
    const unconfiguredGraphService = new TeamworkGraphService(
      {
        async executeAsCurrentUser() {
          throw new Error("Should not execute when query key is unconfigured");
        },
      },
      () => {
        throw new Error("missing");
      },
    );

    const container = createAppContainer({
      sqlExecutor: executor,
      authContextService: new AuthContextService({ getAppContext: () => undefined }),
      teamworkGraphService: unconfiguredGraphService,
      ensureMigrated: async () => undefined,
      getMigrationCount: async () => 8,
    });
    const handler = buildResolverDefinitions(container);

    const callAs = async <T>(
      functionKey: string,
      payload: Record<string, unknown>,
      tenant: string,
      accountId: string,
    ): Promise<ResolverEnvelope<T>> => {
      return (await handler(
        { call: { functionKey, payload }, context: {} },
        { installContext: tenant, principal: { accountId } },
      )) as ResolverEnvelope<T>;
    };

    const created = await callAs<{ id: string }>(
      "createCampaign",
      { name: "Tenant Alpha Campaign" },
      "tenant-alpha",
      "acc-alpha-admin",
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const planId = created.data.id;

    // Tenant Beta cannot read Tenant Alpha's campaign, canaries, matrix, cycles, or audit events.
    const betaList = await callAs<Array<{ id: string }>>(
      "listCampaigns",
      {},
      "tenant-beta",
      "acc-alpha-admin",
    );
    expect(betaList).toEqual({ ok: true, data: [] });

    for (const [fn, payload, expectedCode] of [
      ["getCampaignDetails", { campaignId: planId }, ErrorCode.CAMPAIGN_NOT_FOUND],
      ["listCanaries", { campaignId: planId }, ErrorCode.CAMPAIGN_NOT_FOUND],
      ["listParticipants", { campaignId: planId }, ErrorCode.CAMPAIGN_NOT_FOUND],
      ["getVisibilityMatrix", { campaignId: planId }, ErrorCode.CAMPAIGN_NOT_FOUND],
      ["listCycles", { campaignId: planId }, ErrorCode.CAMPAIGN_NOT_FOUND],
      ["getAuditHistory", { campaignId: planId }, ErrorCode.CAMPAIGN_NOT_FOUND],
    ] as const) {
      const res = await callAs<unknown>(fn, payload, "tenant-beta", "acc-alpha-admin");
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe(expectedCode);
      }
    }

    // Add participant + canary + matrix + cycle in Tenant Alpha and verify unconfigured TWG query becomes INCONCLUSIVE.
    const participantRes = await callAs<{ id: string }>(
      "addParticipant",
      {
        campaignId: planId,
        accountId: "acc-alpha-fin",
        displayLabel: "Finance",
        roleLabel: "Finance tester",
      },
      "tenant-alpha",
      "acc-alpha-admin",
    );
    expect(participantRes.ok).toBe(true);
    if (!participantRes.ok) return;

    const canaryRes = await callAs<{ id: string }>(
      "registerCanary",
      {
        campaignId: planId,
        provider: "sharepoint",
        externalObjectId: "ext-alpha-doc-1",
        label: "Company Handbook",
        isPositiveControl: true,
        checkpointType: "ADMIN_ATTESTED",
      },
      "tenant-alpha",
      "acc-alpha-admin",
    );
    expect(canaryRes.ok).toBe(true);
    if (!canaryRes.ok) return;

    const matrixRes = await callAs<unknown[]>(
      "saveVisibilityMatrix",
      {
        campaignId: planId,
        expectations: [
          {
            participantId: participantRes.data.id,
            canaryId: canaryRes.data.id,
            expectedVisible: true,
          },
        ],
      },
      "tenant-alpha",
      "acc-alpha-admin",
    );
    expect(matrixRes.ok).toBe(true);

    const cycleRes = await callAs<{ id: string }>(
      "startCycle",
      { campaignId: planId },
      "tenant-alpha",
      "acc-alpha-admin",
    );
    expect(cycleRes.ok).toBe(true);
    if (!cycleRes.ok) return;

    const testRunRes = await callAs<{
      runId: string;
      outcome: string;
      results: Array<{ observedVisible: boolean | null; outcome: string }>;
    }>("runMyAccessTest", { cycleId: cycleRes.data.id }, "tenant-alpha", "acc-alpha-fin");

    expect(testRunRes.ok).toBe(true);
    if (!testRunRes.ok) return;
    expect(testRunRes.data.outcome).toBe(Outcome.INCONCLUSIVE);
    expect(testRunRes.data.results[0]?.observedVisible).toBeNull();
    expect(db.test_run[0]?.status).toBe(RunStatus.FAILED);

    // Tenant Beta cannot access Tenant Alpha's cycle or run evidence.
    const betaCycle = await callAs<unknown>(
      "getCycleResults",
      { cycleId: cycleRes.data.id },
      "tenant-beta",
      "acc-alpha-admin",
    );
    expect(betaCycle.ok).toBe(false);
    if (!betaCycle.ok) {
      expect(betaCycle.error.code).toBe(ErrorCode.CYCLE_NOT_FOUND);
    }

    const betaRun = await callAs<unknown>(
      "getRunEvidence",
      { runId: testRunRes.data.runId },
      "tenant-beta",
      "acc-alpha-admin",
    );
    expect(betaRun.ok).toBe(false);
    if (!betaRun.ok) {
      expect(betaRun.error.code).toBe(ErrorCode.RUN_NOT_FOUND);
    }
  });
});
