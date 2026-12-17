import { CycleStatus } from "../domain/enums";
import type { CycleStatusValue, TestCycle } from "../domain/types";
import { fromSqlDateTime, nowUtcIso, toSqlDateTime } from "../shared/time";
import { forgeSqlExecutor, generateUuid, type SqlExecutor } from "./sql";

interface CycleRow {
  id: string;
  tenant_id: string;
  plan_id: string;
  started_by: string;
  started_at: string | Date;
  completed_at: string | Date | null;
  status: string;
}

function mapCycleRow(row: CycleRow): TestCycle {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    planId: row.plan_id,
    startedBy: row.started_by,
    startedAt: fromSqlDateTime(row.started_at),
    ...(row.completed_at ? { completedAt: fromSqlDateTime(row.completed_at) } : {}),
    status: row.status as CycleStatusValue,
  };
}

export class CycleRepository {
  private readonly executor: SqlExecutor;

  constructor(executor: SqlExecutor = forgeSqlExecutor) {
    this.executor = executor;
  }

  async listByCampaign(tenantId: string, planId: string): Promise<TestCycle[]> {
    const rows = await this.executor.query<CycleRow>(
      `SELECT id, tenant_id, plan_id, started_by, started_at, completed_at, status
       FROM test_cycle
       WHERE tenant_id = ? AND plan_id = ?
       ORDER BY started_at DESC`,
      [tenantId, planId],
    );
    return rows.map(mapCycleRow);
  }

  async findById(tenantId: string, cycleId: string): Promise<TestCycle | null> {
    const rows = await this.executor.query<CycleRow>(
      `SELECT id, tenant_id, plan_id, started_by, started_at, completed_at, status
       FROM test_cycle
       WHERE tenant_id = ? AND id = ?
       LIMIT 1`,
      [tenantId, cycleId],
    );
    return rows[0] ? mapCycleRow(rows[0]) : null;
  }

  async findLatestByCampaign(tenantId: string, planId: string): Promise<TestCycle | null> {
    const rows = await this.executor.query<CycleRow>(
      `SELECT id, tenant_id, plan_id, started_by, started_at, completed_at, status
       FROM test_cycle
       WHERE tenant_id = ? AND plan_id = ?
       ORDER BY started_at DESC
       LIMIT 1`,
      [tenantId, planId],
    );
    return rows[0] ? mapCycleRow(rows[0]) : null;
  }

  async create(
    tenantId: string,
    input: { planId: string; startedBy: string; status?: CycleStatusValue },
  ): Promise<TestCycle> {
    const id = generateUuid();
    const startedAt = nowUtcIso();
    const status = input.status ?? CycleStatus.RUNNING;

    await this.executor.execute(
      `INSERT INTO test_cycle (id, tenant_id, plan_id, started_by, started_at, completed_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, tenantId, input.planId, input.startedBy, toSqlDateTime(startedAt), null, status],
    );

    return {
      id,
      tenantId,
      planId: input.planId,
      startedBy: input.startedBy,
      startedAt,
      status,
    };
  }

  async updateStatus(
    tenantId: string,
    planId: string,
    cycleId: string,
    status: CycleStatusValue,
    completedAt?: string,
  ): Promise<TestCycle | null> {
    const existing = await this.findById(tenantId, cycleId);
    if (!existing || existing.planId !== planId) {
      return null;
    }

    const nextCompletedAt = completedAt ?? existing.completedAt;
    await this.executor.execute(
      `UPDATE test_cycle
       SET status = ?, completed_at = ?
       WHERE tenant_id = ? AND plan_id = ? AND id = ?`,
      [status, nextCompletedAt ? toSqlDateTime(nextCompletedAt) : null, tenantId, planId, cycleId],
    );

    return {
      ...existing,
      status,
      ...(nextCompletedAt ? { completedAt: nextCompletedAt } : {}),
    };
  }
}
