import type { VisibilityExpectation } from "../domain/types";
import { fromSqlDateTime, nowUtcIso, toSqlDateTime } from "../shared/time";
import { forgeSqlExecutor, fromSqlBool, generateUuid, toSqlBool, type SqlExecutor } from "./sql";

interface ExpectationRow {
  id: string;
  tenant_id: string;
  plan_id: string;
  participant_id: string;
  canary_id: string;
  expected_visible: number | boolean;
  created_at: string | Date;
  updated_at: string | Date;
}

function mapExpectationRow(row: ExpectationRow): VisibilityExpectation {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    planId: row.plan_id,
    participantId: row.participant_id,
    canaryId: row.canary_id,
    expectedVisible: fromSqlBool(row.expected_visible),
    createdAt: fromSqlDateTime(row.created_at),
    updatedAt: fromSqlDateTime(row.updated_at),
  };
}

export class ExpectationRepository {
  private readonly executor: SqlExecutor;

  constructor(executor: SqlExecutor = forgeSqlExecutor) {
    this.executor = executor;
  }

  async listByCampaign(tenantId: string, planId: string): Promise<VisibilityExpectation[]> {
    const rows = await this.executor.query<ExpectationRow>(
      `SELECT id, tenant_id, plan_id, participant_id, canary_id, expected_visible, created_at, updated_at
       FROM visibility_expectation
       WHERE tenant_id = ? AND plan_id = ?
       ORDER BY created_at ASC`,
      [tenantId, planId],
    );
    return rows.map(mapExpectationRow);
  }

  async listForParticipant(
    tenantId: string,
    planId: string,
    participantId: string,
  ): Promise<VisibilityExpectation[]> {
    const rows = await this.executor.query<ExpectationRow>(
      `SELECT id, tenant_id, plan_id, participant_id, canary_id, expected_visible, created_at, updated_at
       FROM visibility_expectation
       WHERE tenant_id = ? AND plan_id = ? AND participant_id = ?
       ORDER BY created_at ASC`,
      [tenantId, planId, participantId],
    );
    return rows.map(mapExpectationRow);
  }

  async replaceMatrix(
    tenantId: string,
    planId: string,
    cells: ReadonlyArray<{ participantId: string; canaryId: string; expectedVisible: boolean }>,
  ): Promise<VisibilityExpectation[]> {
    const existing = await this.listByCampaign(tenantId, planId);
    const existingByKey = new Map<string, VisibilityExpectation>();
    for (const item of existing) {
      existingByKey.set(`${item.participantId}::${item.canaryId}`, item);
    }

    const desiredKeys = new Set<string>();
    const results: VisibilityExpectation[] = [];
    const now = nowUtcIso();
    const sqlNow = toSqlDateTime(now);

    for (const cell of cells) {
      const key = `${cell.participantId}::${cell.canaryId}`;
      desiredKeys.add(key);
      const prev = existingByKey.get(key);
      if (prev) {
        if (prev.expectedVisible !== cell.expectedVisible) {
          await this.executor.execute(
            `UPDATE visibility_expectation
             SET expected_visible = ?, updated_at = ?
             WHERE tenant_id = ? AND plan_id = ? AND id = ?`,
            [toSqlBool(cell.expectedVisible), sqlNow, tenantId, planId, prev.id],
          );
          results.push({ ...prev, expectedVisible: cell.expectedVisible, updatedAt: now });
        } else {
          results.push(prev);
        }
      } else {
        const id = generateUuid();
        await this.executor.execute(
          `INSERT INTO visibility_expectation (
             id, tenant_id, plan_id, participant_id, canary_id, expected_visible, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            tenantId,
            planId,
            cell.participantId,
            cell.canaryId,
            toSqlBool(cell.expectedVisible),
            sqlNow,
            sqlNow,
          ],
        );
        results.push({
          id,
          tenantId,
          planId,
          participantId: cell.participantId,
          canaryId: cell.canaryId,
          expectedVisible: cell.expectedVisible,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    for (const prev of existing) {
      const key = `${prev.participantId}::${prev.canaryId}`;
      if (!desiredKeys.has(key)) {
        await this.executor.execute(
          `DELETE FROM visibility_expectation
           WHERE tenant_id = ? AND plan_id = ? AND id = ?`,
          [tenantId, planId, prev.id],
        );
      }
    }

    return results;
  }
}
