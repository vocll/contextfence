import type { RunStatusValue, TestRun } from "../domain/types";
import { fromSqlDateTime, nowUtcIso, toSqlDateTime } from "../shared/time";
import { forgeSqlExecutor, fromSqlBool, generateUuid, toSqlBool, type SqlExecutor } from "./sql";

export interface StoredTestRun extends TestRun {
  positiveControlSatisfied: boolean;
}

interface RunRow {
  id: string;
  tenant_id: string;
  cycle_id: string;
  participant_id: string;
  authenticated_account_id: string;
  query_key_version: string;
  request_time: string | Date;
  status: string;
  error_code: string | null;
  positive_control_satisfied: number | boolean;
}

function mapRunRow(row: RunRow): StoredTestRun {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    cycleId: row.cycle_id,
    participantId: row.participant_id,
    authenticatedAccountId: row.authenticated_account_id,
    queryKeyVersion: row.query_key_version,
    requestTime: fromSqlDateTime(row.request_time),
    status: row.status as RunStatusValue,
    ...(row.error_code ? { errorCode: row.error_code } : {}),
    positiveControlSatisfied: fromSqlBool(row.positive_control_satisfied),
  };
}

export class RunRepository {
  private readonly executor: SqlExecutor;

  constructor(executor: SqlExecutor = forgeSqlExecutor) {
    this.executor = executor;
  }

  async listByCycle(tenantId: string, cycleId: string): Promise<StoredTestRun[]> {
    const rows = await this.executor.query<RunRow>(
      `SELECT id, tenant_id, cycle_id, participant_id, authenticated_account_id,
              query_key_version, request_time, status, error_code, positive_control_satisfied
       FROM test_run
       WHERE tenant_id = ? AND cycle_id = ?
       ORDER BY request_time ASC`,
      [tenantId, cycleId],
    );
    return rows.map(mapRunRow);
  }

  async listByParticipant(tenantId: string, participantId: string): Promise<StoredTestRun[]> {
    const rows = await this.executor.query<RunRow>(
      `SELECT id, tenant_id, cycle_id, participant_id, authenticated_account_id,
              query_key_version, request_time, status, error_code, positive_control_satisfied
       FROM test_run
       WHERE tenant_id = ? AND participant_id = ?
       ORDER BY request_time DESC`,
      [tenantId, participantId],
    );
    return rows.map(mapRunRow);
  }

  async findById(tenantId: string, runId: string): Promise<StoredTestRun | null> {
    const rows = await this.executor.query<RunRow>(
      `SELECT id, tenant_id, cycle_id, participant_id, authenticated_account_id,
              query_key_version, request_time, status, error_code, positive_control_satisfied
       FROM test_run
       WHERE tenant_id = ? AND id = ?
       LIMIT 1`,
      [tenantId, runId],
    );
    return rows[0] ? mapRunRow(rows[0]) : null;
  }

  async create(
    tenantId: string,
    input: {
      cycleId: string;
      participantId: string;
      authenticatedAccountId: string;
      queryKeyVersion: string;
      status: RunStatusValue;
      errorCode?: string;
      positiveControlSatisfied: boolean;
      requestTime?: string;
    },
  ): Promise<StoredTestRun> {
    const id = generateUuid();
    const requestTime = input.requestTime ?? nowUtcIso();

    await this.executor.execute(
      `INSERT INTO test_run (
         id, tenant_id, cycle_id, participant_id, authenticated_account_id,
         query_key_version, request_time, status, error_code, positive_control_satisfied
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        tenantId,
        input.cycleId,
        input.participantId,
        input.authenticatedAccountId,
        input.queryKeyVersion,
        toSqlDateTime(requestTime),
        input.status,
        input.errorCode ?? null,
        toSqlBool(input.positiveControlSatisfied),
      ],
    );

    return {
      id,
      tenantId,
      cycleId: input.cycleId,
      participantId: input.participantId,
      authenticatedAccountId: input.authenticatedAccountId,
      queryKeyVersion: input.queryKeyVersion,
      requestTime,
      status: input.status,
      ...(input.errorCode ? { errorCode: input.errorCode } : {}),
      positiveControlSatisfied: input.positiveControlSatisfied,
    };
  }

  async completeRun(
    tenantId: string,
    runId: string,
    patch: {
      status: RunStatusValue;
      errorCode?: string;
      positiveControlSatisfied: boolean;
    },
  ): Promise<StoredTestRun | null> {
    const existing = await this.findById(tenantId, runId);
    if (!existing) {
      return null;
    }

    await this.executor.execute(
      `UPDATE test_run
       SET status = ?, error_code = ?, positive_control_satisfied = ?
       WHERE tenant_id = ? AND id = ?`,
      [
        patch.status,
        patch.errorCode ?? null,
        toSqlBool(patch.positiveControlSatisfied),
        tenantId,
        runId,
      ],
    );

    return {
      ...existing,
      status: patch.status,
      positiveControlSatisfied: patch.positiveControlSatisfied,
      ...(patch.errorCode ? { errorCode: patch.errorCode } : {}),
    };
  }
}
