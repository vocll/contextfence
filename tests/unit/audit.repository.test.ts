import { describe, expect, it } from "vitest";
import { AuditRepository, sanitizeAuditPayload } from "../../src/repositories/audit.repository";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";

describe("AuditRepository", () => {
  it("redacts disallowed secrets/body fields and truncates long values", () => {
    const sanitized = sanitizeAuditPayload({
      campaignId: "plan-1",
      token: "secret-oauth-token",
      documentBody: "confidential file contents",
      note: "x".repeat(300),
    });

    const parsed = JSON.parse(sanitized ?? "{}") as Record<string, string>;
    expect(parsed.campaignId).toBe("plan-1");
    expect(parsed.token).toBe("[REDACTED]");
    expect(parsed.documentBody).toBe("[REDACTED]");
    expect(parsed.note?.length).toBeLessThanOrEqual(241);
  });

  it("handles empty entityIds safely and parameterizes IN clauses under tenant scope", async () => {
    const calls: Array<{ statement: string; params: SqlParam[] }> = [];
    const executor: SqlExecutor = {
      async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
        calls.push({ statement, params });
        return [
          {
            id: "aud-1",
            tenant_id: "tenant-a",
            actor_account_id: "acc-admin",
            event_type: "CAMPAIGN_CREATED",
            entity_type: "test_plan",
            entity_id: "plan-1",
            created_at: "2026-12-11 10:00:00.000",
            redacted_payload: '{"name":"Finance Knowledge Visibility"}',
          },
        ] as unknown as Row[];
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

    const repo = new AuditRepository(executor);
    expect(await repo.listByEntityIds("tenant-a", [])).toEqual([]);
    expect(calls).toHaveLength(0);

    const events = await repo.listByEntityIds("tenant-a", ["plan-1", "plan-1", "cyc-1"], 50);
    expect(events).toHaveLength(1);
    expect(calls[0]?.statement).toContain("WHERE tenant_id = ? AND entity_id IN (?, ?)");
    expect(calls[0]?.params).toEqual(["tenant-a", "plan-1", "cyc-1", 50]);
  });
});
