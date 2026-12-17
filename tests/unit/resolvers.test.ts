import { describe, expect, it } from "vitest";
import { ErrorCode } from "../../src/domain/errors";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { buildResolverDefinitions } from "../../src/resolvers";
import { createAppContainer, type ResolverEnvelope } from "../../src/resolvers/shared";
import { AuthContextService } from "../../src/services/auth-context.service";

function makeInMemoryResolverSql(): SqlExecutor {
  const plans: Array<Record<string, unknown>> = [];
  const audits: Array<Record<string, unknown>> = [];

  return {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      if (statement.includes("FROM test_plan")) {
        if (statement.includes("AND name = ?")) {
          return plans.filter((p) => p.tenant_id === params[0] && p.name === params[1]) as Row[];
        }
        return plans.filter((p) => p.tenant_id === params[0]) as Row[];
      }
      if (statement.includes("FROM audit_event")) {
        return audits.filter((a) => a.tenant_id === params[0]) as Row[];
      }
      return [];
    },
    async execute(statement: string, params: SqlParam[] = []) {
      if (statement.startsWith("INSERT INTO test_plan")) {
        plans.push({
          id: params[0],
          tenant_id: params[1],
          name: params[2],
          status: params[3],
          created_by: params[4],
          created_at: params[5],
          updated_at: params[6],
        });
      } else if (statement.startsWith("INSERT INTO audit_event")) {
        audits.push({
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

describe("Validated Forge resolver contracts", () => {
  const container = createAppContainer({
    sqlExecutor: makeInMemoryResolverSql(),
    authContextService: new AuthContextService({ getAppContext: () => undefined }),
    ensureMigrated: async () => undefined,
    getMigrationCount: async () => 8,
  });
  const handler = buildResolverDefinitions(container);

  it("executes healthCheck and getCurrentUser with trusted Forge runtime payload", async () => {
    const health = (await handler(
      { call: { functionKey: "healthCheck", payload: {} }, context: {} },
      { installContext: "ari:cloud:jira::site/tenant-1", principal: { accountId: "acc-admin" } },
    )) as ResolverEnvelope<{ status: string; migrationVersionCount: number }>;

    expect(health.ok).toBe(true);
    if (health.ok) {
      expect(health.data.status).toBe("ok");
      expect(health.data.migrationVersionCount).toBe(8);
    }

    const user = (await handler(
      { call: { functionKey: "getCurrentUser", payload: {} }, context: {} },
      { installContext: "ari:cloud:jira::site/tenant-1", principal: { accountId: "acc-admin" } },
    )) as ResolverEnvelope<{ accountId: string; tenantId: string; isAdmin: boolean }>;

    expect(user).toEqual({
      ok: true,
      data: {
        accountId: "acc-admin",
        tenantId: "ari:cloud:jira::site/tenant-1",
        isAdmin: true,
        assignedCampaignIds: [],
      },
    });
  });

  it("validates createCampaign input and returns safe error envelopes without stack traces", async () => {
    const invalid = (await handler(
      { call: { functionKey: "createCampaign", payload: { name: "   " } }, context: {} },
      { installContext: "ari:cloud:jira::site/tenant-1", principal: { accountId: "acc-admin" } },
    )) as ResolverEnvelope<unknown>;

    expect(invalid).toEqual({
      ok: false,
      error: {
        code: ErrorCode.INVALID_INPUT,
        message: "name is required",
        retryable: false,
      },
    });

    const created = (await handler(
      {
        call: { functionKey: "createCampaign", payload: { name: "Finance Knowledge Visibility" } },
        context: {},
      },
      { installContext: "ari:cloud:jira::site/tenant-1", principal: { accountId: "acc-admin" } },
    )) as ResolverEnvelope<{ name: string; status: string }>;

    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.data.name).toBe("Finance Knowledge Visibility");
      expect(created.data.status).toBe("DRAFT");
    }

    const unauth = (await handler(
      { call: { functionKey: "listCampaigns", payload: {} }, context: {} },
      { installContext: "ari:cloud:jira::site/tenant-1" },
    )) as ResolverEnvelope<unknown>;

    expect(unauth.ok).toBe(false);
    if (!unauth.ok) {
      expect(unauth.error.code).toBe(ErrorCode.AUTHENTICATION_REQUIRED);
    }
  });
});
