export type Outcome = "PASS" | "FAIL" | "INCONCLUSIVE";
export type CampaignStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type CycleStatus = "RUNNING" | "COMPLETED" | "PARTIAL" | "FAILED";
export type RunStatus = "RUNNING" | "COMPLETED" | "FAILED";
export type CheckpointType = "ADMIN_ATTESTED" | "SYSTEM_VERIFIED" | "UNKNOWN";

export interface ApiError {
  code: string;
  message: string;
  retryable: boolean;
}

export type ResolverEnvelope<T> = { ok: true; data: T } | { ok: false; error: ApiError };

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
  status: CampaignStatus;
  participantCount: number;
  canaryCount: number;
  latestOutcome?: Outcome;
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
  checkpointType: CheckpointType;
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
  outcome: Outcome;
  reasonCode: string;
}

export interface AccessTestResponse {
  runId: string;
  cycleId: string;
  authenticatedUserLabel: string;
  queryKeyVersion: string;
  requestTime: string;
  outcome: Outcome;
  positiveControlSatisfied: boolean;
  results: CanaryResultView[];
}

export interface CycleSummaryView {
  id: string;
  planId: string;
  startedBy: string;
  startedAt: string;
  completedAt?: string;
  status: CycleStatus;
  runCount: number;
  latestOutcome?: Outcome;
}

export interface RunEvidenceView {
  runId: string;
  cycleId: string;
  participantId: string;
  participantLabel: string;
  authenticatedAccountId: string;
  queryKeyVersion: string;
  requestTime: string;
  status: RunStatus;
  errorCode?: string;
  positiveControlSatisfied: boolean;
  results: CanaryResultView[];
}

export interface CycleResultsView {
  cycle: CycleSummaryView;
  runs: RunEvidenceView[];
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
  earlierOutcome: Outcome;
  laterOutcome: Outcome;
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
