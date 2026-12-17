import { CheckpointType } from "../domain/enums";
import type { CanaryDocument, CheckpointTypeValue } from "../domain/types";
import { fromSqlDateTime, nowUtcIso, toSqlDateTime } from "../shared/time";
import {
  forgeSqlExecutor,
  fromSqlBool,
  generateUuid,
  hashExternalObjectId,
  toSqlBool,
  type SqlExecutor,
} from "./sql";

interface CanaryRow {
  id: string;
  tenant_id: string;
  plan_id: string;
  provider: string;
  external_object_id: string;
  label: string;
  source_url: string | null;
  active: number | boolean;
  is_positive_control: number | boolean;
  last_confirmed_index_at: string | Date | null;
  checkpoint_type: string;
  checkpoint_actor_account_id: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

function mapCanaryRow(row: CanaryRow): CanaryDocument {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    planId: row.plan_id,
    provider: row.provider,
    externalObjectId: row.external_object_id,
    label: row.label,
    ...(row.source_url ? { sourceUrl: row.source_url } : {}),
    active: fromSqlBool(row.active),
    isPositiveControl: fromSqlBool(row.is_positive_control),
    ...(row.last_confirmed_index_at
      ? { lastConfirmedIndexAt: fromSqlDateTime(row.last_confirmed_index_at) }
      : {}),
    checkpointType: row.checkpoint_type as CheckpointTypeValue,
    ...(row.checkpoint_actor_account_id
      ? { checkpointActorAccountId: row.checkpoint_actor_account_id }
      : {}),
    createdAt: fromSqlDateTime(row.created_at),
    updatedAt: fromSqlDateTime(row.updated_at),
  };
}

export class CanaryRepository {
  private readonly executor: SqlExecutor;

  constructor(executor: SqlExecutor = forgeSqlExecutor) {
    this.executor = executor;
  }

  async listByCampaign(tenantId: string, planId: string): Promise<CanaryDocument[]> {
    const rows = await this.executor.query<CanaryRow>(
      `SELECT id, tenant_id, plan_id, provider, external_object_id, label, source_url,
              active, is_positive_control, last_confirmed_index_at, checkpoint_type,
              checkpoint_actor_account_id, created_at, updated_at
       FROM canary_document
       WHERE tenant_id = ? AND plan_id = ?
       ORDER BY created_at ASC`,
      [tenantId, planId],
    );
    return rows.map(mapCanaryRow);
  }

  async listActiveByCampaign(tenantId: string, planId: string): Promise<CanaryDocument[]> {
    const rows = await this.executor.query<CanaryRow>(
      `SELECT id, tenant_id, plan_id, provider, external_object_id, label, source_url,
              active, is_positive_control, last_confirmed_index_at, checkpoint_type,
              checkpoint_actor_account_id, created_at, updated_at
       FROM canary_document
       WHERE tenant_id = ? AND plan_id = ? AND active = 1
       ORDER BY created_at ASC`,
      [tenantId, planId],
    );
    return rows.map(mapCanaryRow);
  }

  async findById(tenantId: string, canaryId: string): Promise<CanaryDocument | null> {
    const rows = await this.executor.query<CanaryRow>(
      `SELECT id, tenant_id, plan_id, provider, external_object_id, label, source_url,
              active, is_positive_control, last_confirmed_index_at, checkpoint_type,
              checkpoint_actor_account_id, created_at, updated_at
       FROM canary_document
       WHERE tenant_id = ? AND id = ?
       LIMIT 1`,
      [tenantId, canaryId],
    );
    return rows[0] ? mapCanaryRow(rows[0]) : null;
  }

  async findByExternalId(
    tenantId: string,
    planId: string,
    provider: string,
    externalObjectId: string,
  ): Promise<CanaryDocument | null> {
    const hash = hashExternalObjectId(externalObjectId);
    const rows = await this.executor.query<CanaryRow>(
      `SELECT id, tenant_id, plan_id, provider, external_object_id, label, source_url,
              active, is_positive_control, last_confirmed_index_at, checkpoint_type,
              checkpoint_actor_account_id, created_at, updated_at
       FROM canary_document
       WHERE tenant_id = ? AND plan_id = ? AND provider = ? AND external_object_id_hash = ?
       LIMIT 1`,
      [tenantId, planId, provider, hash],
    );
    return rows[0] ? mapCanaryRow(rows[0]) : null;
  }

  async create(
    tenantId: string,
    input: {
      planId: string;
      provider: string;
      externalObjectId: string;
      label: string;
      sourceUrl?: string;
      isPositiveControl?: boolean;
      checkpointType?: CheckpointTypeValue;
      lastConfirmedIndexAt?: string;
      checkpointActorAccountId?: string;
    },
  ): Promise<CanaryDocument> {
    const id = generateUuid();
    const now = nowUtcIso();
    const sqlNow = toSqlDateTime(now);
    const hash = hashExternalObjectId(input.externalObjectId);
    const isPositiveControl = input.isPositiveControl ?? false;
    const checkpointType = input.checkpointType ?? CheckpointType.UNKNOWN;

    await this.executor.execute(
      `INSERT INTO canary_document (
         id, tenant_id, plan_id, provider, external_object_id, external_object_id_hash,
         label, source_url, active, is_positive_control, last_confirmed_index_at,
         checkpoint_type, checkpoint_actor_account_id, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        tenantId,
        input.planId,
        input.provider,
        input.externalObjectId,
        hash,
        input.label,
        input.sourceUrl ?? null,
        1,
        toSqlBool(isPositiveControl),
        input.lastConfirmedIndexAt ? toSqlDateTime(input.lastConfirmedIndexAt) : null,
        checkpointType,
        input.checkpointActorAccountId ?? null,
        sqlNow,
        sqlNow,
      ],
    );

    return {
      id,
      tenantId,
      planId: input.planId,
      provider: input.provider,
      externalObjectId: input.externalObjectId,
      label: input.label,
      ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
      active: true,
      isPositiveControl,
      ...(input.lastConfirmedIndexAt ? { lastConfirmedIndexAt: input.lastConfirmedIndexAt } : {}),
      checkpointType,
      ...(input.checkpointActorAccountId
        ? { checkpointActorAccountId: input.checkpointActorAccountId }
        : {}),
      createdAt: now,
      updatedAt: now,
    };
  }

  async updateCheckpoint(
    tenantId: string,
    planId: string,
    canaryId: string,
    input: {
      checkpointType: CheckpointTypeValue;
      lastConfirmedIndexAt: string;
      checkpointActorAccountId: string;
      isPositiveControl?: boolean;
    },
  ): Promise<CanaryDocument | null> {
    const existing = await this.findById(tenantId, canaryId);
    if (!existing || existing.planId !== planId) {
      return null;
    }

    const updatedAt = nowUtcIso();
    const isPositiveControl = input.isPositiveControl ?? existing.isPositiveControl ?? false;

    await this.executor.execute(
      `UPDATE canary_document
       SET checkpoint_type = ?,
           last_confirmed_index_at = ?,
           checkpoint_actor_account_id = ?,
           is_positive_control = ?,
           updated_at = ?
       WHERE tenant_id = ? AND plan_id = ? AND id = ?`,
      [
        input.checkpointType,
        toSqlDateTime(input.lastConfirmedIndexAt),
        input.checkpointActorAccountId,
        toSqlBool(isPositiveControl),
        toSqlDateTime(updatedAt),
        tenantId,
        planId,
        canaryId,
      ],
    );

    return {
      ...existing,
      checkpointType: input.checkpointType,
      lastConfirmedIndexAt: input.lastConfirmedIndexAt,
      checkpointActorAccountId: input.checkpointActorAccountId,
      isPositiveControl,
      updatedAt,
    };
  }

  async setActive(
    tenantId: string,
    planId: string,
    canaryId: string,
    active: boolean,
  ): Promise<CanaryDocument | null> {
    const existing = await this.findById(tenantId, canaryId);
    if (!existing || existing.planId !== planId) {
      return null;
    }

    const updatedAt = nowUtcIso();
    await this.executor.execute(
      `UPDATE canary_document
       SET active = ?, updated_at = ?
       WHERE tenant_id = ? AND plan_id = ? AND id = ?`,
      [toSqlBool(active), toSqlDateTime(updatedAt), tenantId, planId, canaryId],
    );

    return {
      ...existing,
      active,
      updatedAt,
    };
  }
}
