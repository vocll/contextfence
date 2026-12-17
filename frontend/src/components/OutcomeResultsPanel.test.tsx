import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OutcomeResultsPanel } from "./OutcomeResultsPanel";

describe("OutcomeResultsPanel", () => {
  it("distinguishes PASS, FAIL, and INCONCLUSIVE outcomes with reason explanations", () => {
    render(
      <OutcomeResultsPanel
        caption="Test evaluation results"
        outcome="FAIL"
        positiveControlSatisfied
        results={[
          {
            canaryId: "c1",
            label: "Company Handbook",
            expectedVisible: true,
            observedVisible: true,
            outcome: "PASS",
            reasonCode: "EXPECTED_VISIBILITY_MATCH",
          },
          {
            canaryId: "c2",
            label: "FY2027 Finance Budget",
            expectedVisible: false,
            observedVisible: true,
            outcome: "FAIL",
            reasonCode: "UNEXPECTED_DOCUMENT_ACCESS",
          },
          {
            canaryId: "c3",
            label: "Engineering Architecture Notes",
            expectedVisible: true,
            observedVisible: null,
            outcome: "INCONCLUSIVE",
            reasonCode: "FRESHNESS_OR_EXISTENCE_UNVERIFIED",
          },
        ]}
      />,
    );

    expect(screen.getByText("Overall: FAIL")).toBeInTheDocument();
    expect(screen.getByText("1 PASS")).toBeInTheDocument();
    expect(screen.getByText("1 FAIL")).toBeInTheDocument();
    expect(screen.getByText("1 INCONCLUSIVE")).toBeInTheDocument();
    expect(screen.getByText("UNEXPECTED_DOCUMENT_ACCESS")).toBeInTheDocument();
    expect(screen.getByText("FRESHNESS_OR_EXISTENCE_UNVERIFIED")).toBeInTheDocument();
    expect(screen.getByText(/Positive-control baseline succeeded/i)).toBeInTheDocument();
  });

  it("warns clearly when positive control is not satisfied", () => {
    render(
      <OutcomeResultsPanel
        caption="Test evaluation results"
        outcome="INCONCLUSIVE"
        positiveControlSatisfied={false}
        results={[
          {
            canaryId: "c2",
            label: "FY2027 Finance Budget",
            expectedVisible: false,
            observedVisible: false,
            outcome: "INCONCLUSIVE",
            reasonCode: "POSITIVE_CONTROL_MISSING",
          },
        ]}
      />,
    );

    expect(screen.getByText(/Positive-control baseline was NOT satisfied/i)).toBeInTheDocument();
    expect(screen.getByText("POSITIVE_CONTROL_MISSING")).toBeInTheDocument();
  });
});
