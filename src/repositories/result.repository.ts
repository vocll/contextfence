import type { OutcomeValue, TestResult } from "../domain/types";
import { fromSqlDateTime, nowUtcIso, toSqlDateTime } from "../shared/time";
import { forgeSqlExecutor, fromSqlBool, generateUuid, toSqlBool, type SqlExecutor } from "./sql";

interface ResultRow {
  id: string;
  tenant_id: string;
  run_id: string;
  canary_id: string;
  expected_visible: number | boolean;
  observed_visible: number | boolean | null;
  outcome: string;
  reason_code: string;
  created_at: string | Date;
}

function mapResultRow(row: ResultRow): TestResult {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    runId: row.run_id,
    canaryId: row.canary_id,
    expectedVisible: fromSqlBool(row.expected_visible),
    observedVisible:
      row.observed_visible === null || row.observed_visible === undefined
        ? null
        : fromSqlBool(row.observed_visible),
    outcome: row.outcome as OutcomeValue,
    reasonCode: row.reason_code,
    createdAt: fromSqlDateTime(row.created_at),
  };
}

export class ResultRepository {
  private readonly executor: SqlExecutor;

  constructor(executor: SqlExecutor = forgeSqlExecutor) {
    this.executor = executor;
  }

  async listByRun(tenantId: string, runId: string): Promise<TestResult[]> {
    const rows = await this.executor.query<ResultRow>(
      `SELECT id, tenant_id, run_id, canary_id, expected_visible, observed_visible, outcome, reason_code, created_at
       FROM test_result
       WHERE tenant_id = ? AND run_id = ?
       ORDER BY created_at ASC`,
      [tenantId, runId],
    );
    return rows.map(mapResultRow);
  }

  async createMany(
    tenantId: string,
    runId: string,
    entries: ReadonlyArray<{
      canaryId: string;
      expectedVisible: boolean;
      observedVisible: boolean | null;
      outcome: OutcomeValue;
      reasonCode: string;
    }>,
  ): Promise<TestResult[]> {
    const created: TestResult[] = [];
    const now = nowUtcIso();
    const sqlNow = toSqlDateTime(now);

    for (const entry of entries) {
      const id = generateUuid();
      await this.executor.execute(
        `INSERT INTO test_result (
           id, tenant_id, run_id, canary_id, expected_visible, observed_visible, outcome, reason_code, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          tenantId,
          runId,
          entry.canaryId,
          toSqlBool(entry.expectedVisible),
          entry.observedVisible === null ? null : toSqlBool(entry.observedVisible),
          entry.outcome,
          entry.reasonCode,
          sqlNow,
        ],
      );

      created.push({
        id,
        tenantId,
        runId,
        canaryId: entry.canaryId,
        expectedVisible: entry.expectedVisible,
        observedVisible: entry.observedVisible,
        outcome: entry.outcome,
        reasonCode: entry.reasonCode,
        createdAt: now,
      });
    }

    return created;
  }
}
