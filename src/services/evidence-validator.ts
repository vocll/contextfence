import { CheckpointType } from "../domain/enums";
import type { CanaryDocument, EvidenceContext, VisibilityExpectation } from "../domain/types";
import type { NormalizedGraphResult } from "./query-result-normalizer";

export interface EvidenceValidationOptions {
  maxCheckpointAgeMs: number;
  nowMs?: number;
}

const DEFAULT_MAX_CHECKPOINT_AGE_MS = 24 * 60 * 60 * 1000;

export class EvidenceValidator {
  /**
   * Computes whether positive-control canaries expected to be visible to the current participant
   * actually returned in the Teamwork Graph query.
   */
  isPositiveControlSatisfied(
    normalized: NormalizedGraphResult,
    canaries: readonly CanaryDocument[],
    expectationsByCanaryId: ReadonlyMap<string, VisibilityExpectation>,
  ): boolean {
    if (!normalized.querySucceeded || normalized.graphErrors.length > 0) {
      return false;
    }

    const expectedPositiveControls = canaries.filter((canary) => {
      if (!canary.active || !canary.isPositiveControl) {
        return false;
      }
      const expectation = expectationsByCanaryId.get(canary.id);
      return expectation?.expectedVisible === true;
    });

    if (expectedPositiveControls.length === 0) {
      return false;
    }

    return expectedPositiveControls.every((canary) =>
      normalized.observedExternalIds.has(canary.externalObjectId.trim()),
    );
  }

  /**
   * Produces per-canary evidence sufficiency flags prior to deterministic policy evaluation.
   */
  validateCanaryEvidence(
    canary: CanaryDocument,
    observedVisible: boolean,
    normalized: NormalizedGraphResult,
    positiveControlSatisfied: boolean,
    options: EvidenceValidationOptions = { maxCheckpointAgeMs: DEFAULT_MAX_CHECKPOINT_AGE_MS },
  ): EvidenceContext {
    const querySucceeded = normalized.querySucceeded && normalized.graphErrors.length === 0;
    const hasValidIdentity =
      canary.active &&
      canary.provider.trim().length > 0 &&
      canary.externalObjectId.trim().length > 0;

    const hasConfirmedCheckpoint =
      canary.checkpointType !== CheckpointType.UNKNOWN && Boolean(canary.lastConfirmedIndexAt);

    const targetExistenceVerified = hasValidIdentity && (observedVisible || hasConfirmedCheckpoint);

    const freshnessSufficient = this.isCheckpointFresh(canary, options);

    return {
      querySucceeded,
      positiveControlSatisfied,
      targetExistenceVerified,
      freshnessSufficient,
      graphErrors: [...normalized.graphErrors],
    };
  }

  private isCheckpointFresh(canary: CanaryDocument, options: EvidenceValidationOptions): boolean {
    if (canary.checkpointType === CheckpointType.UNKNOWN || !canary.lastConfirmedIndexAt) {
      return false;
    }

    const confirmedAtMs = Date.parse(canary.lastConfirmedIndexAt);
    if (Number.isNaN(confirmedAtMs)) {
      return false;
    }

    const nowMs = options.nowMs ?? Date.now();
    // Reject future-dated checkpoints and checkpoints older than the configured freshness window.
    if (confirmedAtMs > nowMs + 60_000) {
      return false;
    }
    return nowMs - confirmedAtMs <= options.maxCheckpointAgeMs;
  }
}
