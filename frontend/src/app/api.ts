import { invoke } from "@forge/bridge";
import type {
  AccessTestResponse,
  ApiError,
  AuditEventView,
  CampaignDetails,
  CampaignStatus,
  CampaignSummary,
  CanaryView,
  CheckpointType,
  CurrentUserView,
  CycleResultsView,
  CycleSummaryView,
  HealthCheckResponse,
  ParticipantView,
  ResolverEnvelope,
  RunComparisonView,
  RunEvidenceView,
  VisibilityCell,
} from "../types/api";

export class ContextFenceApiError extends Error implements ApiError {
  readonly code: string;
  readonly retryable: boolean;

  constructor(error: ApiError) {
    super(error.message);
    this.name = "ContextFenceApiError";
    this.code = error.code;
    this.retryable = error.retryable;
  }
}

export function normalizeApiError(error: unknown): ContextFenceApiError {
  if (error instanceof ContextFenceApiError) {
    return error;
  }

  if (typeof error === "object" && error !== null) {
    const record = error as Record<string, unknown>;
    if (
      typeof record.code === "string" &&
      typeof record.message === "string" &&
      typeof record.retryable === "boolean"
    ) {
      return new ContextFenceApiError({
        code: record.code,
        message: record.message,
        retryable: record.retryable,
      });
    }
    if (typeof record.message === "string" && record.message.trim().length > 0) {
      return new ContextFenceApiError({
        code: "BRIDGE_ERROR",
        message: "Unable to communicate with the Forge backend safely. Please retry.",
        retryable: true,
      });
    }
  }

  return new ContextFenceApiError({
    code: "INTERNAL_ERROR",
    message: "An unexpected error occurred while contacting ContextFence.",
    retryable: true,
  });
}

function isResolverEnvelope<T>(value: unknown): value is ResolverEnvelope<T> {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    typeof (value as { ok: unknown }).ok === "boolean"
  );
}

export async function invokeResolver<TInput extends Record<string, unknown>, TOutput>(
  resolverName: string,
  payload: TInput,
): Promise<TOutput> {
  try {
    const raw = await invoke<TInput, ResolverEnvelope<TOutput> | TOutput>(resolverName, payload);
    if (isResolverEnvelope<TOutput>(raw)) {
      if (!raw.ok) {
        throw new ContextFenceApiError(raw.error);
      }
      return raw.data;
    }
    return raw as TOutput;
  } catch (error) {
    throw normalizeApiError(error);
  }
}

export const api = {
  healthCheck: () => invokeResolver<Record<string, never>, HealthCheckResponse>("healthCheck", {}),

  getCurrentUser: () =>
    invokeResolver<Record<string, never>, CurrentUserView>("getCurrentUser", {}),

  listCampaigns: () =>
    invokeResolver<Record<string, never>, CampaignSummary[]>("listCampaigns", {}),

  createCampaign: (input: { name: string }) =>
    invokeResolver<{ name: string }, CampaignSummary>("createCampaign", input),

  getCampaignDetails: (input: { campaignId: string }) =>
    invokeResolver<{ campaignId: string }, CampaignDetails>("getCampaignDetails", input),

  updateCampaign: (input: { campaignId: string; name?: string; status?: CampaignStatus }) =>
    invokeResolver<typeof input, CampaignSummary>("updateCampaign", input),

  archiveCampaign: (input: { campaignId: string }) =>
    invokeResolver<{ campaignId: string }, CampaignSummary>("archiveCampaign", input),

  listCanaries: (input: { campaignId: string }) =>
    invokeResolver<{ campaignId: string }, CanaryView[]>("listCanaries", input),

  registerCanary: (input: {
    campaignId: string;
    provider: string;
    externalObjectId: string;
    label: string;
    sourceUrl?: string;
    isPositiveControl?: boolean;
    checkpointType?: CheckpointType;
    lastConfirmedIndexAt?: string;
  }) => invokeResolver<typeof input, CanaryView>("registerCanary", input),

  updateCanary: (input: {
    campaignId: string;
    canaryId: string;
    confirmedAt?: string;
    isPositiveControl?: boolean;
  }) => invokeResolver<typeof input, CanaryView>("updateCanary", input),

  deactivateCanary: (input: { campaignId: string; canaryId: string }) =>
    invokeResolver<{ campaignId: string; canaryId: string }, CanaryView>("deactivateCanary", input),

  listParticipants: (input: { campaignId: string }) =>
    invokeResolver<{ campaignId: string }, ParticipantView[]>("listParticipants", input),

  addParticipant: (input: {
    campaignId: string;
    accountId: string;
    displayLabel: string;
    roleLabel: string;
  }) => invokeResolver<typeof input, ParticipantView>("addParticipant", input),

  deactivateParticipant: (input: { campaignId: string; participantId: string }) =>
    invokeResolver<{ campaignId: string; participantId: string }, ParticipantView>(
      "deactivateParticipant",
      input,
    ),

  getVisibilityMatrix: (input: { campaignId: string }) =>
    invokeResolver<{ campaignId: string }, VisibilityCell[]>("getVisibilityMatrix", input),

  saveVisibilityMatrix: (input: { campaignId: string; expectations: VisibilityCell[] }) =>
    invokeResolver<typeof input, VisibilityCell[]>("saveVisibilityMatrix", input),

  startCycle: (input: { campaignId: string }) =>
    invokeResolver<{ campaignId: string }, CycleSummaryView>("startCycle", input),

  runMyAccessTest: (input: { cycleId: string }) =>
    invokeResolver<{ cycleId: string }, AccessTestResponse>("runMyAccessTest", {
      cycleId: input.cycleId,
    }),

  finalizeCycle: (input: { cycleId: string }) =>
    invokeResolver<{ cycleId: string }, CycleSummaryView>("finalizeCycle", input),

  getCycleResults: (input: { cycleId: string }) =>
    invokeResolver<{ cycleId: string }, CycleResultsView>("getCycleResults", input),

  getRunEvidence: (input: { runId: string }) =>
    invokeResolver<{ runId: string }, RunEvidenceView>("getRunEvidence", input),

  listCycles: (input: { campaignId: string }) =>
    invokeResolver<{ campaignId: string }, CycleSummaryView[]>("listCycles", input),

  compareRuns: (input: { earlierRunId: string; laterRunId: string }) =>
    invokeResolver<{ earlierRunId: string; laterRunId: string }, RunComparisonView>(
      "compareRuns",
      input,
    ),

  getAuditHistory: (input: { campaignId: string }) =>
    invokeResolver<{ campaignId: string }, AuditEventView[]>("getAuditHistory", input),
};
