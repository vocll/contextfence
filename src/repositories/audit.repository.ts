import type { AuditEvent } from "../domain/types";
import { fromSqlDateTime, nowUtcIso, toSqlDateTime } from "../shared/time";
import { forgeSqlExecutor, generateUuid, type SqlExecutor } from "./sql";

interface AuditRow {
  id: string;
  tenant_id: string;
  actor_account_id: string;
  event_type: string;
  entity_type: string;
  entity_id: string;
  created_at: string | Date;
  redacted_payload: string | null;
}

const DISALLOWED_PAYLOAD_KEYS = new Set([
  "body",
  "documentbody",
  "content",
  "rawpayload",
  "externalobjectid",
  "token",
  "accesstoken",
  "refreshtoken",
  "password",
  "secret",
  "cookie",
  "authorization",
]);

function mapAuditRow(row: AuditRow): AuditEvent {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    actorAccountId: row.actor_account_id,
    eventType: row.event_type,
    entityType: row.entity_type,
    entityId: row.entity_id,
    createdAt: fromSqlDateTime(row.created_at),
    ...(row.redacted_payload ? { redactedPayload: row.redacted_payload } : {}),
  };
}

function sanitizeNestedValue(key: string, value: unknown): unknown {
  if (key && DISALLOWED_PAYLOAD_KEYS.has(key.toLowerCase())) {
    return "[REDACTED]";
  }
  if (typeof value === "string") {
    return value.length > 240 ? `${value.slice(0, 240)}…` : value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeNestedValue("", item));
  }
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeNestedValue(k, v);
    }
    return out;
  }
  return value;
}

export function sanitizeAuditPayload(payload?: Record<string, unknown>): string | undefined {
  if (!payload) {
    return undefined;
  }

  const sanitized = sanitizeNestedValue("", payload) as Record<string, unknown>;
  const serialized = JSON.stringify(sanitized);
  return serialized.length > 2000 ? `${serialized.slice(0, 1997)}...` : serialized;
}

export class AuditRepository {
  private readonly executor: SqlExecutor;

  constructor(executor: SqlExecutor = forgeSqlExecutor) {
    this.executor = executor;
  }

  async record(
    tenantId: string,
    input: {
      actorAccountId: string;
      eventType: string;
      entityType: string;
      entityId: string;
      payload?: Record<string, unknown>;
    },
  ): Promise<AuditEvent> {
    const id = generateUuid();
    const createdAt = nowUtcIso();
    const redactedPayload = sanitizeAuditPayload(input.payload);

    await this.executor.execute(
      `INSERT INTO audit_event (
         id, tenant_id, actor_account_id, event_type, entity_type, entity_id, created_at, redacted_payload
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        tenantId,
        input.actorAccountId,
        input.eventType,
        input.entityType,
        input.entityId,
        toSqlDateTime(createdAt),
        redactedPayload ?? null,
      ],
    );

    return {
      id,
      tenantId,
      actorAccountId: input.actorAccountId,
      eventType: input.eventType,
      entityType: input.entityType,
      entityId: input.entityId,
      createdAt,
      ...(redactedPayload ? { redactedPayload } : {}),
    };
  }

  async listByEntityIds(
    tenantId: string,
    entityIds: readonly string[],
    limit = 100,
  ): Promise<AuditEvent[]> {
    const uniqueIds = Array.from(new Set(entityIds.filter((id) => id.trim().length > 0)));
    if (uniqueIds.length === 0) {
      return [];
    }

    const boundedLimit = Math.min(Math.max(Math.trunc(limit), 1), 250);
    const placeholders = uniqueIds.map(() => "?").join(", ");
    const rows = await this.executor.query<AuditRow>(
      `SELECT id, tenant_id, actor_account_id, event_type, entity_type, entity_id, created_at, redacted_payload
       FROM audit_event
       WHERE tenant_id = ? AND entity_id IN (${placeholders})
       ORDER BY created_at DESC
       LIMIT ?`,
      [tenantId, ...uniqueIds, boundedLimit],
    );
    return rows.map(mapAuditRow);
  }
}
