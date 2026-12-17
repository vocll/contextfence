import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  enqueueAllMigrations,
  ensureSchemaMigrated,
  getMigrationVersionsCount,
  INITIAL_MIGRATIONS,
  resetMigrationCacheForTesting,
  runSchemaMigrations,
  type MigrationRunnerLike,
} from "../../src/migrations";

const schemaPath = path.resolve(process.cwd(), "src/migrations/001_initial_schema.sql");

function makeFakeRunner(): {
  runner: MigrationRunnerLike;
  enqueued: Array<{ name: string; statement: string }>;
  applied: Array<{ id: number; name: string; migratedAt: Date }>;
} {
  const enqueued: Array<{ name: string; statement: string }> = [];
  const applied: Array<{ id: number; name: string; migratedAt: Date }> = [];

  const runner: MigrationRunnerLike = {
    enqueue(name: string, statement: string) {
      if (!enqueued.some((m) => m.name === name)) {
        enqueued.push({ name, statement });
      }
      return runner as ReturnType<MigrationRunnerLike["enqueue"]>;
    },
    async list() {
      return [...applied];
    },
    async run() {
      const newlyApplied: string[] = [];
      for (const m of enqueued) {
        if (!applied.some((prev) => prev.name === m.name)) {
          applied.push({
            id: applied.length + 1,
            name: m.name,
            migratedAt: new Date(),
          });
          newlyApplied.push(m.name);
        }
      }
      return newlyApplied;
    },
  };

  return { runner, enqueued, applied };
}

describe("Forge SQL migration lifecycle", () => {
  beforeEach(() => {
    resetMigrationCacheForTesting();
  });

  it("keeps INITIAL_MIGRATIONS synchronized with 001_initial_schema.sql", () => {
    const rawSql = fs.readFileSync(schemaPath, "utf8");
    const fileStatements = rawSql
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n")
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    expect(INITIAL_MIGRATIONS).toHaveLength(fileStatements.length);
    for (let i = 0; i < INITIAL_MIGRATIONS.length; i++) {
      expect(INITIAL_MIGRATIONS[i]?.statement.trim()).toBe(fileStatements[i]);
    }
  });

  it("applies all 8 migrations once and is idempotent on repeated runs", async () => {
    const { runner, enqueued, applied } = makeFakeRunner();

    enqueueAllMigrations(runner);
    expect(enqueued).toHaveLength(8);

    const firstRun = await runSchemaMigrations(runner);
    expect(firstRun).toHaveLength(8);
    expect(applied).toHaveLength(8);

    // Repeat run should skip already-applied migrations cleanly.
    const secondRun = await runSchemaMigrations(runner);
    expect(secondRun).toHaveLength(0);
    expect(applied).toHaveLength(8);

    await ensureSchemaMigrated(runner);
    expect(await getMigrationVersionsCount(runner)).toBe(8);
  });
});
