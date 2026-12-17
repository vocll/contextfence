import { createHash, randomUUID } from "node:crypto";
import { sql, type Result, type UpdateQueryResponse } from "@forge/sql";

export type SqlParam = string | number | boolean | null;

export interface SqlExecutor {
  query<Row>(statement: string, params?: SqlParam[]): Promise<Row[]>;
  execute(statement: string, params?: SqlParam[]): Promise<UpdateQueryResponse>;
}

/**
 * Default Forge SQL executor using strictly parameterized prepared statements.
 */
export const forgeSqlExecutor: SqlExecutor = {
  async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
    const stmt = sql.prepare<Row>(statement);
    if (params.length > 0) {
      stmt.bindParams(...params);
    }
    const result: Result<Row> = await stmt.execute();
    return Array.isArray(result.rows) ? result.rows : [];
  },

  async execute(statement: string, params: SqlParam[] = []): Promise<UpdateQueryResponse> {
    const stmt = sql.prepare<UpdateQueryResponse>(statement);
    if (params.length > 0) {
      stmt.bindParams(...params);
    }
    const result = await stmt.execute();
    return result.rows;
  },
};

export function generateUuid(): string {
  return randomUUID();
}

export function hashExternalObjectId(externalObjectId: string): string {
  return createHash("sha256").update(externalObjectId.trim(), "utf8").digest("hex");
}

export function toSqlBool(value: boolean): number {
  return value ? 1 : 0;
}

export function fromSqlBool(value: unknown): boolean {
  return value === 1 || value === true || value === "1";
}
