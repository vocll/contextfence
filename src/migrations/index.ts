import { migrationRunner } from "@forge/sql";
import { logEvent } from "../shared/logger";

export interface MigrationDefinition {
  name: string;
  statement: string;
}

// Kept inline in TypeScript so Forge bundler includes every DDL statement reliably without fs reads.
// Verified in unit tests to remain strictly synchronized with src/migrations/001_initial_schema.sql.
export const INITIAL_MIGRATIONS: readonly MigrationDefinition[] = [
  {
    name: "v001_01_create_test_plan",
    statement: `CREATE TABLE IF NOT EXISTS test_plan (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  name VARCHAR(160) NOT NULL,
  status VARCHAR(24) NOT NULL,
  created_by VARCHAR(255) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  INDEX idx_test_plan_tenant_status (tenant_id, status)
)`,
  },
  {
    name: "v001_02_create_canary_document",
    statement: `CREATE TABLE IF NOT EXISTS canary_document (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  provider VARCHAR(80) NOT NULL,
  external_object_id VARCHAR(512) NOT NULL,
  external_object_id_hash CHAR(64) NOT NULL,
  label VARCHAR(160) NOT NULL,
  source_url TEXT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  is_positive_control TINYINT(1) NOT NULL DEFAULT 0,
  last_confirmed_index_at DATETIME(3) NULL,
  checkpoint_type VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
  checkpoint_actor_account_id VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  INDEX idx_canary_tenant_active (tenant_id, active),
  INDEX idx_canary_tenant_plan (tenant_id, plan_id),
  UNIQUE INDEX uq_canary_tenant_external (tenant_id, plan_id, provider, external_object_id_hash)
)`,
  },
  {
    name: "v001_03_create_test_participant",
    statement: `CREATE TABLE IF NOT EXISTS test_participant (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  account_id VARCHAR(255) NOT NULL,
  display_label VARCHAR(160) NOT NULL,
  role_label VARCHAR(80) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  INDEX idx_participant_tenant_plan (tenant_id, plan_id),
  INDEX idx_participant_account (tenant_id, account_id),
  UNIQUE INDEX uq_participant_plan_account (tenant_id, plan_id, account_id)
)`,
  },
  {
    name: "v001_04_create_visibility_expectation",
    statement: `CREATE TABLE IF NOT EXISTS visibility_expectation (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  participant_id VARCHAR(36) NOT NULL,
  canary_id VARCHAR(36) NOT NULL,
  expected_visible TINYINT(1) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE INDEX uq_expectation_matrix_cell (tenant_id, plan_id, participant_id, canary_id),
  INDEX idx_expectation_plan (tenant_id, plan_id)
)`,
  },
  {
    name: "v001_05_create_test_cycle",
    statement: `CREATE TABLE IF NOT EXISTS test_cycle (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  started_by VARCHAR(255) NOT NULL,
  started_at DATETIME(3) NOT NULL,
  completed_at DATETIME(3) NULL,
  status VARCHAR(24) NOT NULL,
  INDEX idx_cycle_plan_started (tenant_id, plan_id, started_at)
)`,
  },
  {
    name: "v001_06_create_test_run",
    statement: `CREATE TABLE IF NOT EXISTS test_run (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  cycle_id VARCHAR(36) NOT NULL,
  participant_id VARCHAR(36) NOT NULL,
  authenticated_account_id VARCHAR(255) NOT NULL,
  query_key_version VARCHAR(160) NOT NULL,
  request_time DATETIME(3) NOT NULL,
  status VARCHAR(24) NOT NULL,
  error_code VARCHAR(100) NULL,
  positive_control_satisfied TINYINT(1) NOT NULL DEFAULT 0,
  INDEX idx_run_cycle (tenant_id, cycle_id),
  INDEX idx_run_participant (tenant_id, participant_id, request_time)
)`,
  },
  {
    name: "v001_07_create_test_result",
    statement: `CREATE TABLE IF NOT EXISTS test_result (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  run_id VARCHAR(36) NOT NULL,
  canary_id VARCHAR(36) NOT NULL,
  expected_visible TINYINT(1) NOT NULL,
  observed_visible TINYINT(1) NULL,
  outcome VARCHAR(24) NOT NULL,
  reason_code VARCHAR(100) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  UNIQUE INDEX uq_result_run_canary (tenant_id, run_id, canary_id),
  INDEX idx_result_run (tenant_id, run_id)
)`,
  },
  {
    name: "v001_08_create_audit_event",
    statement: `CREATE TABLE IF NOT EXISTS audit_event (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  actor_account_id VARCHAR(255) NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  redacted_payload TEXT NULL,
  INDEX idx_audit_tenant_created (tenant_id, created_at),
  INDEX idx_audit_entity (tenant_id, entity_type, entity_id)
)`,
  },
];

export type MigrationRunnerLike = Pick<typeof migrationRunner, "enqueue" | "run" | "list">;

let activeMigrationPromise: Promise<string[]> | null = null;
let migrationsAppliedInContainer = false;

export function enqueueAllMigrations(runner: MigrationRunnerLike = migrationRunner): void {
  for (const migration of INITIAL_MIGRATIONS) {
    runner.enqueue(migration.name, migration.statement);
  }
}

export async function runSchemaMigrations(
  runner: MigrationRunnerLike = migrationRunner,
): Promise<string[]> {
  enqueueAllMigrations(runner);
  const applied = await runner.run();
  if (applied.length > 0) {
    logEvent("info", "Applied Forge SQL migrations", { applied });
  }
  return applied;
}

/**
 * Ensures schema migrations have run once per warm container lifecycle and safely deduplicates concurrent calls.
 */
export async function ensureSchemaMigrated(
  runner: MigrationRunnerLike = migrationRunner,
): Promise<void> {
  if (migrationsAppliedInContainer && runner === migrationRunner) {
    return;
  }

  if (runner !== migrationRunner) {
    await runSchemaMigrations(runner);
    return;
  }

  if (!activeMigrationPromise) {
    activeMigrationPromise = runSchemaMigrations(runner)
      .then((applied) => {
        migrationsAppliedInContainer = true;
        return applied;
      })
      .finally(() => {
        activeMigrationPromise = null;
      });
  }

  await activeMigrationPromise;
}

export async function getMigrationVersionsCount(
  runner: MigrationRunnerLike = migrationRunner,
): Promise<number> {
  const applied = await runner.list();
  return applied.length;
}

export function resetMigrationCacheForTesting(): void {
  activeMigrationPromise = null;
  migrationsAppliedInContainer = false;
}
