import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fromSqlDateTime, toSqlDateTime } from "../../src/shared/time";

const schemaPath = path.resolve(process.cwd(), "src/migrations/001_initial_schema.sql");

describe("001_initial_schema.sql", () => {
  it("defines all eight tenant-scoped tables without foreign keys", () => {
    const rawSql = fs.readFileSync(schemaPath, "utf8");
    const sqlWithoutComments = rawSql
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n");

    const expectedTables = [
      "test_plan",
      "canary_document",
      "test_participant",
      "visibility_expectation",
      "test_cycle",
      "test_run",
      "test_result",
      "audit_event",
    ];

    for (const table of expectedTables) {
      expect(sqlWithoutComments).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }

    expect(sqlWithoutComments.toUpperCase()).not.toContain("FOREIGN KEY");
    expect(sqlWithoutComments).toContain("external_object_id_hash CHAR(64) NOT NULL");
    expect(sqlWithoutComments).not.toContain("external_object_id(190)");

    // Ensure every CREATE TABLE block includes tenant_id.
    const statements = sqlWithoutComments
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    expect(statements).toHaveLength(8);
    for (const stmt of statements) {
      expect(stmt).toContain("tenant_id VARCHAR(255) NOT NULL");
    }
  });

  it("round-trips UTC timestamps between ISO-8601 and Forge SQL DATETIME(3)", () => {
    const iso = "2026-12-11T10:05:30.123Z";
    const sqlDt = toSqlDateTime(iso);
    expect(sqlDt).toBe("2026-12-11 10:05:30.123");
    expect(fromSqlDateTime(sqlDt)).toBe(iso);
  });
});
