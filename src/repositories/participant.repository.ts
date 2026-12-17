import type { TestParticipant } from "../domain/types";
import { fromSqlDateTime, nowUtcIso, toSqlDateTime } from "../shared/time";
import { forgeSqlExecutor, fromSqlBool, generateUuid, toSqlBool, type SqlExecutor } from "./sql";

interface ParticipantRow {
  id: string;
  tenant_id: string;
  plan_id: string;
  account_id: string;
  display_label: string;
  role_label: string;
  active: number | boolean;
  created_at: string | Date;
  updated_at: string | Date;
}

function mapParticipantRow(row: ParticipantRow): TestParticipant {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    planId: row.plan_id,
    accountId: row.account_id,
    displayLabel: row.display_label,
    roleLabel: row.role_label,
    active: fromSqlBool(row.active),
    createdAt: fromSqlDateTime(row.created_at),
    updatedAt: fromSqlDateTime(row.updated_at),
  };
}

export class ParticipantRepository {
  private readonly executor: SqlExecutor;

  constructor(executor: SqlExecutor = forgeSqlExecutor) {
    this.executor = executor;
  }

  async listByCampaign(tenantId: string, planId: string): Promise<TestParticipant[]> {
    const rows = await this.executor.query<ParticipantRow>(
      `SELECT id, tenant_id, plan_id, account_id, display_label, role_label, active, created_at, updated_at
       FROM test_participant
       WHERE tenant_id = ? AND plan_id = ?
       ORDER BY created_at ASC`,
      [tenantId, planId],
    );
    return rows.map(mapParticipantRow);
  }

  async listActiveByCampaign(tenantId: string, planId: string): Promise<TestParticipant[]> {
    const rows = await this.executor.query<ParticipantRow>(
      `SELECT id, tenant_id, plan_id, account_id, display_label, role_label, active, created_at, updated_at
       FROM test_participant
       WHERE tenant_id = ? AND plan_id = ? AND active = 1
       ORDER BY created_at ASC`,
      [tenantId, planId],
    );
    return rows.map(mapParticipantRow);
  }

  async listCampaignIdsForAccount(tenantId: string, accountId: string): Promise<string[]> {
    const rows = await this.executor.query<{ plan_id: string }>(
      `SELECT DISTINCT plan_id
       FROM test_participant
       WHERE tenant_id = ? AND account_id = ? AND active = 1`,
      [tenantId, accountId],
    );
    return rows.map((row) => row.plan_id);
  }

  async findById(tenantId: string, participantId: string): Promise<TestParticipant | null> {
    const rows = await this.executor.query<ParticipantRow>(
      `SELECT id, tenant_id, plan_id, account_id, display_label, role_label, active, created_at, updated_at
       FROM test_participant
       WHERE tenant_id = ? AND id = ?
       LIMIT 1`,
      [tenantId, participantId],
    );
    return rows[0] ? mapParticipantRow(rows[0]) : null;
  }

  async findByAccountInCampaign(
    tenantId: string,
    planId: string,
    accountId: string,
  ): Promise<TestParticipant | null> {
    const rows = await this.executor.query<ParticipantRow>(
      `SELECT id, tenant_id, plan_id, account_id, display_label, role_label, active, created_at, updated_at
       FROM test_participant
       WHERE tenant_id = ? AND plan_id = ? AND account_id = ?
       LIMIT 1`,
      [tenantId, planId, accountId],
    );
    return rows[0] ? mapParticipantRow(rows[0]) : null;
  }

  async create(
    tenantId: string,
    input: { planId: string; accountId: string; displayLabel: string; roleLabel: string },
  ): Promise<TestParticipant> {
    const id = generateUuid();
    const now = nowUtcIso();
    const sqlNow = toSqlDateTime(now);

    await this.executor.execute(
      `INSERT INTO test_participant (
         id, tenant_id, plan_id, account_id, display_label, role_label, active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        tenantId,
        input.planId,
        input.accountId,
        input.displayLabel,
        input.roleLabel,
        1,
        sqlNow,
        sqlNow,
      ],
    );

    return {
      id,
      tenantId,
      planId: input.planId,
      accountId: input.accountId,
      displayLabel: input.displayLabel,
      roleLabel: input.roleLabel,
      active: true,
      createdAt: now,
      updatedAt: now,
    };
  }

  async setActive(
    tenantId: string,
    planId: string,
    participantId: string,
    active: boolean,
  ): Promise<TestParticipant | null> {
    const existing = await this.findById(tenantId, participantId);
    if (!existing || existing.planId !== planId) {
      return null;
    }

    const updatedAt = nowUtcIso();
    await this.executor.execute(
      `UPDATE test_participant
       SET active = ?, updated_at = ?
       WHERE tenant_id = ? AND plan_id = ? AND id = ?`,
      [toSqlBool(active), toSqlDateTime(updatedAt), tenantId, planId, participantId],
    );

    return {
      ...existing,
      active,
      updatedAt,
    };
  }
}
