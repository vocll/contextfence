import { CampaignStatus } from "../domain/enums";
import type { CampaignStatusValue, TestPlan } from "../domain/types";
import { fromSqlDateTime, nowUtcIso, toSqlDateTime } from "../shared/time";
import { forgeSqlExecutor, generateUuid, type SqlExecutor, type SqlParam } from "./sql";

interface TestPlanRow {
  id: string;
  tenant_id: string;
  name: string;
  status: string;
  created_by: string;
  created_at: string | Date;
  updated_at: string | Date;
}

function mapTestPlanRow(row: TestPlanRow): TestPlan {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    status: row.status as CampaignStatusValue,
    createdBy: row.created_by,
    createdAt: fromSqlDateTime(row.created_at),
    updatedAt: fromSqlDateTime(row.updated_at),
  };
}

export class CampaignRepository {
  private readonly executor: SqlExecutor;

  constructor(executor: SqlExecutor = forgeSqlExecutor) {
    this.executor = executor;
  }

  async listByTenant(tenantId: string): Promise<TestPlan[]> {
    const rows = await this.executor.query<TestPlanRow>(
      `SELECT id, tenant_id, name, status, created_by, created_at, updated_at
       FROM test_plan
       WHERE tenant_id = ?
       ORDER BY updated_at DESC`,
      [tenantId],
    );
    return rows.map(mapTestPlanRow);
  }

  async findById(tenantId: string, planId: string): Promise<TestPlan | null> {
    const rows = await this.executor.query<TestPlanRow>(
      `SELECT id, tenant_id, name, status, created_by, created_at, updated_at
       FROM test_plan
       WHERE tenant_id = ? AND id = ?
       LIMIT 1`,
      [tenantId, planId],
    );
    return rows[0] ? mapTestPlanRow(rows[0]) : null;
  }

  async findByName(tenantId: string, name: string): Promise<TestPlan | null> {
    const rows = await this.executor.query<TestPlanRow>(
      `SELECT id, tenant_id, name, status, created_by, created_at, updated_at
       FROM test_plan
       WHERE tenant_id = ? AND name = ?
       LIMIT 1`,
      [tenantId, name],
    );
    return rows[0] ? mapTestPlanRow(rows[0]) : null;
  }

  async create(
    tenantId: string,
    input: { name: string; createdBy: string; status?: CampaignStatusValue },
  ): Promise<TestPlan> {
    const id = generateUuid();
    const now = nowUtcIso();
    const sqlNow = toSqlDateTime(now);
    const status = input.status ?? CampaignStatus.DRAFT;

    await this.executor.execute(
      `INSERT INTO test_plan (id, tenant_id, name, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, tenantId, input.name, status, input.createdBy, sqlNow, sqlNow],
    );

    return {
      id,
      tenantId,
      name: input.name,
      status,
      createdBy: input.createdBy,
      createdAt: now,
      updatedAt: now,
    };
  }

  async update(
    tenantId: string,
    planId: string,
    patch: { name?: string; status?: CampaignStatusValue },
  ): Promise<TestPlan | null> {
    const existing = await this.findById(tenantId, planId);
    if (!existing) {
      return null;
    }

    const updatedAt = nowUtcIso();
    const setClauses: string[] = [];
    const params: SqlParam[] = [];

    if (patch.name !== undefined) {
      setClauses.push("name = ?");
      params.push(patch.name);
    }
    if (patch.status !== undefined) {
      setClauses.push("status = ?");
      params.push(patch.status);
    }

    setClauses.push("updated_at = ?");
    params.push(toSqlDateTime(updatedAt), tenantId, planId);

    await this.executor.execute(
      `UPDATE test_plan SET ${setClauses.join(", ")} WHERE tenant_id = ? AND id = ?`,
      params,
    );

    return {
      ...existing,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      updatedAt,
    };
  }
}
