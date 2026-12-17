-- ContextFence Forge SQL Initial Schema (8 logical tenant-scoped tables).
-- Note: Forge SQL uses MySQL/TiDB-compatible DDL without enforced foreign keys.
-- Indexes are defined inline within each CREATE TABLE IF NOT EXISTS block so every
-- statement executes atomically and remains idempotent across re-runs.

CREATE TABLE IF NOT EXISTS test_plan (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  name VARCHAR(160) NOT NULL,
  status VARCHAR(24) NOT NULL,
  created_by VARCHAR(255) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  INDEX idx_test_plan_tenant_status (tenant_id, status)
);

CREATE TABLE IF NOT EXISTS canary_document (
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
);

CREATE TABLE IF NOT EXISTS test_participant (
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
);

CREATE TABLE IF NOT EXISTS visibility_expectation (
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
);

CREATE TABLE IF NOT EXISTS test_cycle (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  started_by VARCHAR(255) NOT NULL,
  started_at DATETIME(3) NOT NULL,
  completed_at DATETIME(3) NULL,
  status VARCHAR(24) NOT NULL,
  INDEX idx_cycle_plan_started (tenant_id, plan_id, started_at)
);

CREATE TABLE IF NOT EXISTS test_run (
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
);

CREATE TABLE IF NOT EXISTS test_result (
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
);

CREATE TABLE IF NOT EXISTS audit_event (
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
);
