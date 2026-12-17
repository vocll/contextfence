/**
 * Trusted identity and installation scope extracted exclusively from Forge invocation context.
 */
export interface AuthContext {
  accountId: string;
  tenantId: string;
  environmentId: string;
  environmentType?: string;
}

export type OutcomeValue = "PASS" | "FAIL" | "INCONCLUSIVE";
export type CampaignStatusValue = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type CycleStatusValue = "RUNNING" | "COMPLETED" | "PARTIAL" | "FAILED";
export type RunStatusValue = "RUNNING" | "COMPLETED" | "FAILED";
export type CheckpointTypeValue = "ADMIN_ATTESTED" | "SYSTEM_VERIFIED" | "UNKNOWN";

/**
 * Persisted test campaign configuration and ownership metadata.
 */
export interface TestPlan {
  id: string;
  tenantId: string;
  name: string;
  status: CampaignStatusValue;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Registered canary document identity from a connected external source.
 * Stores only identifying metadata — never document body content.
 */
export interface CanaryDocument {
  id: string;
  tenantId: string;
  planId: string;
  provider: string;
  externalObjectId: string;
  label: string;
  sourceUrl?: string;
  active: boolean;
  isPositiveControl?: boolean;
  lastConfirmedIndexAt?: string;
  checkpointType: CheckpointTypeValue;
  checkpointActorAccountId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Real Atlassian participant assigned to execute visibility tests within a campaign.
 */
export interface TestParticipant {
  id: string;
  tenantId: string;
  planId: string;
  accountId: string;
  displayLabel: string;
  roleLabel: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Explicit expected visibility rule for a single participant/canary pair.
 */
export interface VisibilityExpectation {
  id: string;
  tenantId: string;
  planId: string;
  participantId: string;
  canaryId: string;
  expectedVisible: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Campaign-level execution cycle grouping participant runs.
 */
export interface TestCycle {
  id: string;
  tenantId: string;
  planId: string;
  startedBy: string;
  startedAt: string;
  completedAt?: string;
  status: CycleStatusValue;
}

/**
 * One authenticated user's Teamwork Graph test run within a cycle.
 */
export interface TestRun {
  id: string;
  tenantId: string;
  cycleId: string;
  participantId: string;
  authenticatedAccountId: string;
  queryKeyVersion: string;
  requestTime: string;
  status: RunStatusValue;
  errorCode?: string;
}

/**
 * Per-canary deterministic evaluation record for a single run.
 */
export interface TestResult {
  id: string;
  tenantId: string;
  runId: string;
  canaryId: string;
  expectedVisible: boolean;
  observedVisible: boolean | null;
  outcome: OutcomeValue;
  reasonCode: string;
  createdAt: string;
}

/**
 * Minimal redacted audit trail entry.
 */
export interface AuditEvent {
  id: string;
  tenantId: string;
  actorAccountId: string;
  eventType: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  redactedPayload?: string;
}

/**
 * Normalized Teamwork Graph observation for a registered canary object.
 */
export interface ObservedCanary {
  externalObjectId: string;
  visible: boolean;
}

/**
 * Evidence sufficiency flags evaluated prior to classifying visibility outcomes.
 */
export interface EvidenceContext {
  querySucceeded: boolean;
  positiveControlSatisfied: boolean;
  targetExistenceVerified: boolean;
  freshnessSufficient: boolean;
  graphErrors: string[];
}

/**
 * Input passed to the deterministic PolicyEvaluator.
 */
export interface EvaluationInput {
  expectedVisible: boolean;
  observedVisible: boolean;
  evidence: EvidenceContext;
}

/**
 * Deterministic classification output.
 */
export interface EvaluationResult {
  outcome: OutcomeValue;
  reasonCode: string;
}

/**
 * Browser-safe display contracts shared with the Custom UI.
 */
export interface HealthCheckResponse {
  status: "ok";
  timestamp: string;
  migrationVersionCount: number;
}

export interface CurrentUserView {
  accountId: string;
  tenantId: string;
  isAdmin: boolean;
  assignedCampaignIds: string[];
}

export interface CampaignSummary {
  id: string;
  name: string;
  status: CampaignStatusValue;
  participantCount: number;
  canaryCount: number;
  latestOutcome?: OutcomeValue;
  updatedAt: string;
}

export interface ParticipantView {
  id: string;
  displayLabel: string;
  roleLabel: string;
  active: boolean;
  hasRunInActiveCycle: boolean;
}

export interface CanaryView {
  id: string;
  label: string;
  provider: string;
  externalObjectIdMasked: string;
  sourceUrl?: string;
  active: boolean;
  isPositiveControl?: boolean;
  checkpointType: CheckpointTypeValue;
  lastConfirmedIndexAt?: string;
  checkpointActorAccountId?: string;
}

export interface VisibilityCell {
  participantId: string;
  canaryId: string;
  expectedVisible: boolean;
}

export interface CanaryResultView {
  canaryId: string;
  label: string;
  expectedVisible: boolean;
  observedVisible: boolean | null;
  outcome: OutcomeValue;
  reasonCode: string;
}

export interface AccessTestResponse {
  runId: string;
  cycleId: string;
  authenticatedUserLabel: string;
  queryKeyVersion: string;
  requestTime: string;
  outcome: OutcomeValue;
  positiveControlSatisfied: boolean;
  results: CanaryResultView[];
}

export interface CycleSummaryView {
  id: string;
  planId: string;
  startedBy: string;
  startedAt: string;
  completedAt?: string;
  status: CycleStatusValue;
  runCount: number;
  latestOutcome?: OutcomeValue;
}

export interface RunEvidenceView {
  runId: string;
  cycleId: string;
  participantId: string;
  participantLabel: string;
  authenticatedAccountId: string;
  queryKeyVersion: string;
  requestTime: string;
  status: RunStatusValue;
  errorCode?: string;
  positiveControlSatisfied: boolean;
  results: CanaryResultView[];
}

export interface CampaignDetails {
  campaign: CampaignSummary;
  role: "ADMIN" | "PARTICIPANT";
  activeCycle?: CycleSummaryView;
  participants: ParticipantView[];
  canaries: CanaryView[];
  expectationCount: number;
}

export interface CanaryComparisonDiff {
  canaryId: string;
  label: string;
  earlierObservedVisible: boolean | null;
  laterObservedVisible: boolean | null;
  earlierOutcome: OutcomeValue;
  laterOutcome: OutcomeValue;
  earlierReasonCode: string;
  laterReasonCode: string;
  changed: boolean;
}

export interface RunComparisonView {
  earlierRun: RunEvidenceView;
  laterRun: RunEvidenceView;
  diffs: CanaryComparisonDiff[];
}

export interface AuditEventView {
  id: string;
  actorAccountId: string;
  eventType: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  redactedPayload?: string;
}
