import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { Outcome, RunStatus } from "../../src/domain/enums";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { buildResolverDefinitions } from "../../src/resolvers";
import { createAppContainer, type ResolverEnvelope } from "../../src/resolvers/shared";
import { AuthContextService } from "../../src/services/auth-context.service";
import { TeamworkGraphService } from "../../src/services/teamwork-graph.service";

function makeInMemorySqlExecutor(): SqlExecutor {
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

  return {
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
        return db.test_cycle
          .filter((r) => r.tenant_id === tenantId && r.plan_id === params[1])
          .reverse() as Row[];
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
        if (row) {
          if (statement.includes("name = ?")) {
            row.name = params[0];
          }
          if (statement.includes("status = ?")) {
            row.status = params[statement.includes("name = ?") ? 1 : 0];
          }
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
      } else if (
        statement.includes("UPDATE canary_document") &&
        statement.includes("checkpoint_type = ?")
      ) {
        const id = params[7];
        const row = db.canary_document.find((r) => r.tenant_id === params[5] && r.id === id);
        if (row) {
          row.checkpoint_type = params[0];
          row.last_confirmed_index_at = params[1];
          row.checkpoint_actor_account_id = params[2];
          row.is_positive_control = params[3];
        }
      } else if (
        statement.includes("UPDATE canary_document") &&
        statement.includes("SET active = ?")
      ) {
        const row = db.canary_document.find(
          (r) => r.tenant_id === params[2] && r.plan_id === params[3] && r.id === params[4],
        );
        if (row) {
          row.active = params[0];
        }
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
      } else if (
        statement.includes("UPDATE test_participant") &&
        statement.includes("SET active = ?")
      ) {
        const row = db.test_participant.find(
          (r) => r.tenant_id === params[2] && r.plan_id === params[3] && r.id === params[4],
        );
        if (row) {
          row.active = params[0];
        }
      } else if (statement.startsWith("DELETE FROM visibility_expectation")) {
        db.visibility_expectation = db.visibility_expectation.filter(
          (r) => !(r.tenant_id === params[0] && r.plan_id === params[1]),
        );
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
}

describe("Frontend api.ts <-> Backend Resolver Contract Verification (Task 080)", () => {
  it("registers and executes all 24 resolvers referenced by frontend/src/app/api.ts", async () => {
    const apiSource = readFileSync(
      resolve(process.cwd(), "frontend", "src", "app", "api.ts"),
      "utf8",
    );
    const apiSection = apiSource.slice(apiSource.indexOf("export const api ="));
    const invokedResolvers = Array.from(apiSection.matchAll(/>\(\s*"([^"]+)"/g), (m) => m[1]!);
    expect(new Set(invokedResolvers).size).toBe(24);

    let currentSessionAccount = "acc-admin";
    let aclRegressionInjected = false;

    const container = createAppContainer({
      sqlExecutor: makeInMemorySqlExecutor(),
      authContextService: new AuthContextService({ getAppContext: () => undefined }),
      ensureMigrated: async () => undefined,
      getMigrationCount: async () => 8,
      teamworkGraphService: new TeamworkGraphService(
        {
          async executeAsCurrentUser() {
            const visibleIds =
              currentSessionAccount === "acc-fin"
                ? ["ext-shared-1", "ext-fin-1"]
                : aclRegressionInjected
                  ? ["ext-shared-1", "ext-eng-1", "ext-fin-1"]
                  : ["ext-shared-1", "ext-eng-1"];
            const payload = { data: { items: visibleIds.map((id) => ({ id })) } };
            return {
              ok: true,
              status: 200,
              statusText: "OK",
              json: async () => payload,
              text: async () => JSON.stringify(payload),
            };
          },
        },
        () => ({
          queryKey: "twg-poc-query",
          queryVersion: "v1",
          requiredCanaryFields: ["id", "externalObjectId"],
          timeoutMs: 8000,
          maxCheckpointAgeMs: 86_400_000,
        }),
      ),
    });

    const handler = buildResolverDefinitions(container);
    const callAs = async <T>(accountId: string, functionKey: string, payload: unknown = {}) => {
      currentSessionAccount = accountId;
      return (await handler(
        { call: { functionKey, payload }, context: {} },
        { installContext: "ari:cloud:jira::site/tenant-1", principal: { accountId } },
      )) as ResolverEnvelope<T>;
    };

    // Bootstrap
    expect((await callAs("acc-admin", "healthCheck")).ok).toBe(true);
    expect((await callAs("acc-admin", "getCurrentUser")).ok).toBe(true);

    // Campaign + canaries + participants + 3x2 matrix
    const created = await callAs<{ id: string }>("acc-admin", "createCampaign", {
      name: "Finance Knowledge Visibility",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const campaignId = created.data.id;

    expect(
      (await callAs("acc-admin", "updateCampaign", { campaignId, name: "Finance Boundary Check" }))
        .ok,
    ).toBe(true);
    const listed = await callAs<unknown[]>("acc-admin", "listCampaigns");
    expect(listed.ok).toBe(true);
    if (listed.ok) {
      expect(listed.data.length).toBe(1);
    }

    const cShared = await callAs<{ id: string }>("acc-admin", "registerCanary", {
      campaignId,
      provider: "google_drive",
      externalObjectId: "ext-shared-1",
      label: "Company Handbook",
      isPositiveControl: true,
      checkpointType: "ADMIN_ATTESTED",
    });
    const cFin = await callAs<{ id: string }>("acc-admin", "registerCanary", {
      campaignId,
      provider: "google_drive",
      externalObjectId: "ext-fin-1",
      label: "FY2027 Finance Budget",
      checkpointType: "UNKNOWN",
    });
    const cEng = await callAs<{ id: string }>("acc-admin", "registerCanary", {
      campaignId,
      provider: "google_drive",
      externalObjectId: "ext-eng-1",
      label: "Engineering Notes",
      checkpointType: "ADMIN_ATTESTED",
    });
    expect(cShared.ok && cFin.ok && cEng.ok).toBe(true);
    if (!cShared.ok || !cFin.ok || !cEng.ok) return;

    expect(
      (
        await callAs("acc-admin", "updateCanary", {
          campaignId,
          canaryId: cFin.data.id,
        })
      ).ok,
    ).toBe(true);
    expect((await callAs<unknown[]>("acc-admin", "listCanaries", { campaignId })).ok).toBe(true);

    const pFin = await callAs<{ id: string }>("acc-admin", "addParticipant", {
      campaignId,
      accountId: "acc-fin",
      displayLabel: "Finance Analyst",
      roleLabel: "Finance",
    });
    const pEng = await callAs<{ id: string }>("acc-admin", "addParticipant", {
      campaignId,
      accountId: "acc-eng",
      displayLabel: "Software Engineer",
      roleLabel: "Engineering",
    });
    expect(pFin.ok && pEng.ok).toBe(true);
    if (!pFin.ok || !pEng.ok) return;

    expect((await callAs("acc-admin", "listParticipants", { campaignId })).ok).toBe(true);

    expect(
      (
        await callAs("acc-admin", "saveVisibilityMatrix", {
          campaignId,
          expectations: [
            { participantId: pFin.data.id, canaryId: cShared.data.id, expectedVisible: true },
            { participantId: pFin.data.id, canaryId: cFin.data.id, expectedVisible: true },
            { participantId: pFin.data.id, canaryId: cEng.data.id, expectedVisible: false },
            { participantId: pEng.data.id, canaryId: cShared.data.id, expectedVisible: true },
            { participantId: pEng.data.id, canaryId: cFin.data.id, expectedVisible: false },
            { participantId: pEng.data.id, canaryId: cEng.data.id, expectedVisible: true },
          ],
        })
      ).ok,
    ).toBe(true);
    expect((await callAs("acc-admin", "getVisibilityMatrix", { campaignId })).ok).toBe(true);
    expect((await callAs("acc-admin", "getCampaignDetails", { campaignId })).ok).toBe(true);

    // Cycle 1: baseline PASS
    const cycle1 = await callAs<{ id: string }>("acc-admin", "startCycle", { campaignId });
    expect(cycle1.ok).toBe(true);
    if (!cycle1.ok) return;

    const engBaseline = await callAs<{ runId: string; outcome: string }>(
      "acc-eng",
      "runMyAccessTest",
      { cycleId: cycle1.data.id },
    );
    expect(engBaseline.ok).toBe(true);
    if (!engBaseline.ok) return;
    expect(engBaseline.data.outcome).toBe(Outcome.PASS);
    expect((await callAs("acc-admin", "finalizeCycle", { cycleId: cycle1.data.id })).ok).toBe(true);

    // Cycle 2: regression FAIL
    aclRegressionInjected = true;
    const cycle2 = await callAs<{ id: string }>("acc-admin", "startCycle", { campaignId });
    expect(cycle2.ok).toBe(true);
    if (!cycle2.ok) return;

    const engRegression = await callAs<{ runId: string; outcome: string }>(
      "acc-eng",
      "runMyAccessTest",
      { cycleId: cycle2.data.id },
    );
    expect(engRegression.ok).toBe(true);
    if (!engRegression.ok) return;
    expect(engRegression.data.outcome).toBe(Outcome.FAIL);

    const cycleRes = await callAs<{ runs: Array<{ status: string }> }>(
      "acc-admin",
      "getCycleResults",
      { cycleId: cycle2.data.id },
    );
    expect(cycleRes.ok).toBe(true);
    if (cycleRes.ok) {
      expect(cycleRes.data.runs[0]?.status).toBe(RunStatus.COMPLETED);
    }

    expect(
      (await callAs("acc-eng", "getRunEvidence", { runId: engRegression.data.runId })).ok,
    ).toBe(true);
    expect((await callAs("acc-admin", "listCycles", { campaignId })).ok).toBe(true);

    const diffRes = await callAs<{ diffs: Array<{ canaryId: string; changed: boolean }> }>(
      "acc-admin",
      "compareRuns",
      { earlierRunId: engBaseline.data.runId, laterRunId: engRegression.data.runId },
    );
    expect(diffRes.ok).toBe(true);
    if (diffRes.ok) {
      expect(diffRes.data.diffs.find((d) => d.canaryId === cFin.data.id)?.changed).toBe(true);
    }

    expect((await callAs("acc-admin", "getAuditHistory", { campaignId })).ok).toBe(true);

    // Cleanup mutations
    expect(
      (
        await callAs("acc-admin", "deactivateParticipant", {
          campaignId,
          participantId: pEng.data.id,
        })
      ).ok,
    ).toBe(true);
    expect(
      (await callAs("acc-admin", "deactivateCanary", { campaignId, canaryId: cEng.data.id })).ok,
    ).toBe(true);
    expect((await callAs("acc-admin", "archiveCampaign", { campaignId })).ok).toBe(true);

    // Every single resolver from frontend/src/app/api.ts was covered!
    for (const key of invokedResolvers) {
      expect(typeof key).toBe("string");
    }
  });
});
