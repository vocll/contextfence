import { Outcome } from "../domain/enums";
import { ReasonCode } from "../domain/errors";
import type { EvaluationInput, EvaluationResult, OutcomeValue } from "../domain/types";

/**
 * Deterministically evaluates one canary observation against expected visibility and evidence gates.
 * Never classifies a failed query or uncertain absence as PASS or FAIL.
 */
export function evaluateVisibility(input: EvaluationInput): EvaluationResult {
  const { expectedVisible, observedVisible, evidence } = input;

  if (!evidence.querySucceeded) {
    return { outcome: Outcome.INCONCLUSIVE, reasonCode: ReasonCode.QUERY_FAILED };
  }

  if (evidence.graphErrors.length > 0) {
    return { outcome: Outcome.INCONCLUSIVE, reasonCode: ReasonCode.GRAPH_EXECUTION_ERROR };
  }

  if (!evidence.positiveControlSatisfied) {
    return { outcome: Outcome.INCONCLUSIVE, reasonCode: ReasonCode.POSITIVE_CONTROL_MISSING };
  }

  if (!evidence.targetExistenceVerified || !evidence.freshnessSufficient) {
    return {
      outcome: Outcome.INCONCLUSIVE,
      reasonCode: ReasonCode.FRESHNESS_OR_EXISTENCE_UNVERIFIED,
    };
  }

  if (observedVisible !== expectedVisible) {
    return {
      outcome: Outcome.FAIL,
      reasonCode: observedVisible
        ? ReasonCode.UNEXPECTED_DOCUMENT_ACCESS
        : ReasonCode.EXPECTED_DOCUMENT_NOT_VISIBLE,
    };
  }

  return { outcome: Outcome.PASS, reasonCode: ReasonCode.EXPECTED_VISIBILITY_MATCH };
}

/**
 * Aggregates per-canary outcomes into a run or cycle summary outcome.
 * Precedence: FAIL > INCONCLUSIVE > PASS (empty results are INCONCLUSIVE).
 */
export function summarizeResultsOutcome(
  results: ReadonlyArray<{ outcome: OutcomeValue }>,
): OutcomeValue {
  if (results.length === 0) {
    return Outcome.INCONCLUSIVE;
  }
  if (results.some((r) => r.outcome === Outcome.FAIL)) {
    return Outcome.FAIL;
  }
  if (results.some((r) => r.outcome === Outcome.INCONCLUSIVE)) {
    return Outcome.INCONCLUSIVE;
  }
  return Outcome.PASS;
}

export class PolicyEvaluator {
  evaluate(input: EvaluationInput): EvaluationResult {
    return evaluateVisibility(input);
  }

  summarize(results: ReadonlyArray<{ outcome: OutcomeValue }>): OutcomeValue {
    return summarizeResultsOutcome(results);
  }
}
