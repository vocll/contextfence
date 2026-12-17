import type { BadgeVariant } from "../components/StatusBadge";
import type { CampaignStatus, CycleStatus, RunStatus } from "../types/api";

export function formatTimestamp(iso?: string): string {
  if (!iso) {
    return "Not recorded";
  }
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) {
    return iso;
  }
  return new Date(timestamp).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function campaignStatusVariant(status: CampaignStatus): BadgeVariant {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "DRAFT":
      return "info";
    case "ARCHIVED":
      return "neutral";
  }
}

export function cycleStatusVariant(status: CycleStatus): BadgeVariant {
  switch (status) {
    case "COMPLETED":
      return "success";
    case "RUNNING":
      return "info";
    case "PARTIAL":
      return "warning";
    case "FAILED":
      return "error";
  }
}

export function runStatusVariant(status: RunStatus): BadgeVariant {
  switch (status) {
    case "COMPLETED":
      return "success";
    case "RUNNING":
      return "info";
    case "FAILED":
      return "error";
  }
}

const REASON_DESCRIPTIONS: Record<string, string> = {
  EXPECTED_VISIBILITY_MATCH: "Observed visibility matches the expected visibility matrix.",
  UNEXPECTED_DOCUMENT_ACCESS:
    "Restricted canary was returned in Teamwork Graph results when expected hidden.",
  EXPECTED_DOCUMENT_NOT_VISIBLE:
    "Expected canary was absent despite healthy query, positive control, and checkpoint.",
  QUERY_FAILED: "Teamwork Graph query failed before visibility could be evaluated safely.",
  GRAPH_EXECUTION_ERROR:
    "Teamwork Graph returned GraphQL execution errors; missing rows cannot prove absence.",
  POSITIVE_CONTROL_MISSING:
    "Shared positive-control canary was not returned; absent rows are treated as inconclusive.",
  FRESHNESS_OR_EXISTENCE_UNVERIFIED:
    "Canary indexing checkpoint or object existence could not be confirmed safely.",
  CANARY_ABSENT_FROM_RUN: "Canary was not included in one of the compared runs.",
};

export function describeReasonCode(reasonCode: string): string {
  return REASON_DESCRIPTIONS[reasonCode] ?? "Evaluated against deterministic ContextFence policy.";
}

export function formatVisibilityLabel(value: boolean | null): string {
  if (value === true) return "Visible";
  if (value === false) return "Hidden";
  return "Unknown";
}

const MAX_CHECKPOINT_FRESHNESS_MS = 24 * 60 * 60 * 1000;

export function describeCheckpointFreshness(
  checkpointType: string,
  lastConfirmedIndexAt?: string,
  nowMs = Date.now(),
): { label: string; stale: boolean } {
  if (checkpointType === "UNKNOWN" || !lastConfirmedIndexAt) {
    return { label: "Unverified — confirm sync checkpoint before testing", stale: true };
  }
  const confirmedMs = Date.parse(lastConfirmedIndexAt);
  if (Number.isNaN(confirmedMs)) {
    return { label: "Invalid checkpoint timestamp", stale: true };
  }
  if (nowMs - confirmedMs > MAX_CHECKPOINT_FRESHNESS_MS) {
    return { label: "Older than 24h window — re-attest indexing", stale: true };
  }
  return { label: "Within 24h freshness window", stale: false };
}

export const ERROR_NEXT_ACTIONS: Record<string, string> = {
  AUTHENTICATION_REQUIRED: "Sign in with an active Atlassian account before continuing.",
  NOT_ASSIGNED_TO_CAMPAIGN:
    "Ask a campaign administrator to assign your exact Atlassian accountId in Campaign Setup.",
  FORBIDDEN_ADMIN_ONLY:
    "Switch to a campaign administrator account or ask an admin to perform this configuration step.",
  CAMPAIGN_NOT_FOUND:
    "Return to Overview and select an active campaign in the current tenant workspace.",
  CANARY_NOT_REGISTERED:
    "Register the canary document in Canary Registry before updating expectations or running tests.",
  PARTICIPANT_NOT_FOUND:
    "Verify the participant assignment in Campaign Setup and refresh the page.",
  CYCLE_NOT_FOUND: "Refresh the campaign and select or start an active test cycle.",
  RUN_NOT_FOUND: "Refresh Regression History to inspect currently stored runs.",
  TENANT_SCOPE_VIOLATION:
    "Stay within the active Atlassian site installation; cross-tenant references are blocked.",
  FORGE_SCOPE_MISSING:
    "Review approved Forge scopes in Atlassian site administration or run forge install --upgrade.",
  TEAMWORK_GRAPH_FEATURE_UNAVAILABLE:
    "Confirm Teamwork Graph is enabled for this tenant before retrying.",
  TEAMWORK_GRAPH_QUERY_NOT_FOUND:
    "Validate the configured Teamwork Graph query key in backend configuration before live testing.",
  TEAMWORK_GRAPH_QUERY_FAILED: "Retry the access test once Teamwork Graph connectivity recovers.",
  GRAPH_EXECUTION_ERROR:
    "Inspect Teamwork Graph query permissions and re-run; absent rows are marked INCONCLUSIVE.",
  QUERY_TIMEOUT:
    "Retry when connector load subsides; timed-out runs are safely marked INCONCLUSIVE.",
  CANARY_EXISTENCE_UNVERIFIED:
    "Verify the canary exists in the external source and confirm indexing in Canary Registry.",
  POSITIVE_CONTROL_MISSING:
    "Verify the shared positive-control document is indexed and visible to this account, then re-run.",
  SYNC_FRESHNESS_UNVERIFIED:
    "Confirm connector synchronization in Canary Registry (ADMIN_ATTESTED) within the 24h window.",
  UNEXPECTED_DOCUMENT_ACCESS:
    "Inspect external source permissions immediately and compare before/after runs in Regression History.",
  EXPECTED_DOCUMENT_NOT_VISIBLE:
    "Verify source ACL grants and external indexing status before re-testing.",
  INVALID_INPUT: "Review the inline field validation hints and resubmit.",
  CONFLICT_DUPLICATE: "Use a unique name, accountId, or external object identifier.",
  INTERNAL_ERROR: "Retry safely; no sensitive stack traces or SQL details are exposed.",
};

export function describeErrorNextAction(code?: string): string | null {
  if (!code) {
    return null;
  }
  return ERROR_NEXT_ACTIONS[code] ?? null;
}
