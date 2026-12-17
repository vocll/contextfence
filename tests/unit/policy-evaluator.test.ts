import { describe, expect, it } from "vitest";
import { Outcome } from "../../src/domain/enums";
import { ReasonCode } from "../../src/domain/errors";
import type { EvidenceContext } from "../../src/domain/types";
import { evaluateVisibility, summarizeResultsOutcome } from "../../src/services/policy-evaluator";

const strongEvidence: EvidenceContext = {
  querySucceeded: true,
  positiveControlSatisfied: true,
  targetExistenceVerified: true,
  freshnessSufficient: true,
  graphErrors: [],
};

describe("PolicyEvaluator", () => {
  it("returns PASS when expected and observed match under strong evidence", () => {
    expect(
      evaluateVisibility({
        expectedVisible: true,
        observedVisible: true,
        evidence: strongEvidence,
      }),
    ).toEqual({ outcome: Outcome.PASS, reasonCode: ReasonCode.EXPECTED_VISIBILITY_MATCH });

    expect(
      evaluateVisibility({
        expectedVisible: false,
        observedVisible: false,
        evidence: strongEvidence,
      }),
    ).toEqual({ outcome: Outcome.PASS, reasonCode: ReasonCode.EXPECTED_VISIBILITY_MATCH });
  });

  it("returns FAIL with specific reason code when visibility mismatches under strong evidence", () => {
    expect(
      evaluateVisibility({
        expectedVisible: false,
        observedVisible: true,
        evidence: strongEvidence,
      }),
    ).toEqual({ outcome: Outcome.FAIL, reasonCode: ReasonCode.UNEXPECTED_DOCUMENT_ACCESS });

    expect(
      evaluateVisibility({
        expectedVisible: true,
        observedVisible: false,
        evidence: strongEvidence,
      }),
    ).toEqual({ outcome: Outcome.FAIL, reasonCode: ReasonCode.EXPECTED_DOCUMENT_NOT_VISIBLE });
  });

  it("never classifies failed, errored, or unverified runs as PASS or FAIL", () => {
    expect(
      evaluateVisibility({
        expectedVisible: false,
        observedVisible: false,
        evidence: { ...strongEvidence, querySucceeded: false },
      }),
    ).toEqual({ outcome: Outcome.INCONCLUSIVE, reasonCode: ReasonCode.QUERY_FAILED });

    expect(
      evaluateVisibility({
        expectedVisible: true,
        observedVisible: true,
        evidence: { ...strongEvidence, graphErrors: ["Partial Graph error"] },
      }),
    ).toEqual({ outcome: Outcome.INCONCLUSIVE, reasonCode: ReasonCode.GRAPH_EXECUTION_ERROR });

    expect(
      evaluateVisibility({
        expectedVisible: false,
        observedVisible: false,
        evidence: { ...strongEvidence, positiveControlSatisfied: false },
      }),
    ).toEqual({ outcome: Outcome.INCONCLUSIVE, reasonCode: ReasonCode.POSITIVE_CONTROL_MISSING });

    expect(
      evaluateVisibility({
        expectedVisible: false,
        observedVisible: false,
        evidence: { ...strongEvidence, targetExistenceVerified: false },
      }),
    ).toEqual({
      outcome: Outcome.INCONCLUSIVE,
      reasonCode: ReasonCode.FRESHNESS_OR_EXISTENCE_UNVERIFIED,
    });

    expect(
      evaluateVisibility({
        expectedVisible: false,
        observedVisible: true,
        evidence: { ...strongEvidence, freshnessSufficient: false },
      }),
    ).toEqual({
      outcome: Outcome.INCONCLUSIVE,
      reasonCode: ReasonCode.FRESHNESS_OR_EXISTENCE_UNVERIFIED,
    });
  });

  it("summarizes outcomes with FAIL > INCONCLUSIVE > PASS precedence", () => {
    expect(summarizeResultsOutcome([])).toBe(Outcome.INCONCLUSIVE);
    expect(summarizeResultsOutcome([{ outcome: Outcome.PASS }, { outcome: Outcome.PASS }])).toBe(
      Outcome.PASS,
    );
    expect(
      summarizeResultsOutcome([{ outcome: Outcome.PASS }, { outcome: Outcome.INCONCLUSIVE }]),
    ).toBe(Outcome.INCONCLUSIVE);
    expect(
      summarizeResultsOutcome([
        { outcome: Outcome.PASS },
        { outcome: Outcome.INCONCLUSIVE },
        { outcome: Outcome.FAIL },
      ]),
    ).toBe(Outcome.FAIL);
  });
});
