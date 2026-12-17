import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { api } from "../app/api";
import * as csvExport from "../shared/csvExport";
import { RegressionHistoryPage } from "./RegressionHistoryPage";

const CAMPAIGN_ID = "11111111-1111-4111-8111-111111111111";
const CYCLE_1 = "44444444-4444-4444-8444-444444444401";
const CYCLE_2 = "44444444-4444-4444-8444-444444444402";
const RUN_1 = "55555555-5555-4555-8555-555555555501";
const RUN_2 = "55555555-5555-4555-8555-555555555502";

describe("RegressionHistoryPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(api, "getCampaignDetails").mockResolvedValue({
      campaign: {
        id: CAMPAIGN_ID,
        name: "Finance Boundary Check",
        status: "ACTIVE",
        participantCount: 2,
        canaryCount: 3,
        updatedAt: "2026-12-11T10:00:00.000Z",
      },
      role: "ADMIN",
      expectationCount: 6,
      participants: [],
      canaries: [],
    });
  });

  it("shows honest empty state without synthetic cycles when none exist", async () => {
    vi.spyOn(api, "listCycles").mockResolvedValue([]);
    vi.spyOn(api, "getAuditHistory").mockResolvedValue([]);

    render(<RegressionHistoryPage campaignId={CAMPAIGN_ID} onNavigate={vi.fn()} />);

    expect(await screen.findByText(/No genuine test cycles recorded yet/i)).toBeInTheDocument();
  });

  it("lists genuine cycles, compares baseline vs regression run, and opens run evidence", async () => {
    vi.spyOn(api, "listCycles").mockResolvedValue([
      {
        id: CYCLE_2,
        planId: CAMPAIGN_ID,
        startedBy: "acc-admin",
        startedAt: "2026-12-11T11:00:00.000Z",
        status: "COMPLETED",
        runCount: 1,
        latestOutcome: "FAIL",
      },
      {
        id: CYCLE_1,
        planId: CAMPAIGN_ID,
        startedBy: "acc-admin",
        startedAt: "2026-12-11T10:00:00.000Z",
        status: "COMPLETED",
        runCount: 1,
        latestOutcome: "PASS",
      },
    ]);

    const run1 = {
      runId: RUN_1,
      cycleId: CYCLE_1,
      participantId: "part-eng",
      participantLabel: "Software Engineer",
      authenticatedAccountId: "acc-eng-01",
      queryKeyVersion: "twg-query-v1",
      requestTime: "2026-12-11T10:05:00.000Z",
      status: "COMPLETED" as const,
      positiveControlSatisfied: true,
      results: [
        {
          canaryId: "canary-fin",
          label: "FY2027 Finance Budget",
          expectedVisible: false,
          observedVisible: false,
          outcome: "PASS" as const,
          reasonCode: "EXPECTED_VISIBILITY_MATCH",
        },
      ],
    };

    const run2 = {
      runId: RUN_2,
      cycleId: CYCLE_2,
      participantId: "part-eng",
      participantLabel: "Software Engineer",
      authenticatedAccountId: "acc-eng-01",
      queryKeyVersion: "twg-query-v1",
      requestTime: "2026-12-11T11:05:00.000Z",
      status: "COMPLETED" as const,
      positiveControlSatisfied: true,
      results: [
        {
          canaryId: "canary-fin",
          label: "FY2027 Finance Budget",
          expectedVisible: false,
          observedVisible: true,
          outcome: "FAIL" as const,
          reasonCode: "UNEXPECTED_DOCUMENT_ACCESS",
        },
      ],
    };

    vi.spyOn(api, "getCycleResults").mockImplementation(async ({ cycleId }) => ({
      cycle: {
        id: cycleId,
        planId: CAMPAIGN_ID,
        startedBy: "acc-admin",
        startedAt: "2026-12-11T10:00:00.000Z",
        status: "COMPLETED",
        runCount: 1,
      },
      runs: cycleId === CYCLE_1 ? [run1] : [run2],
    }));

    vi.spyOn(api, "getAuditHistory").mockResolvedValue([
      {
        id: "audit-1",
        actorAccountId: "acc-eng-01",
        eventType: "ACCESS_TEST_EXECUTED",
        entityType: "test_run",
        entityId: RUN_2,
        createdAt: "2026-12-11T11:05:01.000Z",
      },
    ]);

    const compareSpy = vi.spyOn(api, "compareRuns").mockResolvedValue({
      earlierRun: run1,
      laterRun: run2,
      diffs: [
        {
          canaryId: "canary-shared",
          label: "Company Handbook",
          earlierObservedVisible: true,
          laterObservedVisible: true,
          earlierOutcome: "PASS",
          laterOutcome: "PASS",
          earlierReasonCode: "EXPECTED_VISIBILITY_MATCH",
          laterReasonCode: "EXPECTED_VISIBILITY_MATCH",
          changed: false,
        },
        {
          canaryId: "canary-fin",
          label: "FY2027 Finance Budget",
          earlierObservedVisible: false,
          laterObservedVisible: true,
          earlierOutcome: "PASS",
          laterOutcome: "FAIL",
          earlierReasonCode: "EXPECTED_VISIBILITY_MATCH",
          laterReasonCode: "UNEXPECTED_DOCUMENT_ACCESS",
          changed: true,
        },
      ],
    });

    render(<RegressionHistoryPage campaignId={CAMPAIGN_ID} onNavigate={vi.fn()} />);

    expect(await screen.findByText(/Per-canary comparison diff/i).catch(() => null)).toBeNull();
    expect(await screen.findByRole("button", { name: /Compare runs/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Compare runs/i }));

    await waitFor(() => {
      expect(compareSpy).toHaveBeenCalledWith({
        earlierRunId: RUN_1,
        laterRunId: RUN_2,
      });
      expect(screen.getByText("1 change(s)")).toBeInTheDocument();
      expect(screen.getByText(/Regression introduced:/i)).toBeInTheDocument();
      expect(screen.getByText("UNEXPECTED_DOCUMENT_ACCESS")).toBeInTheDocument();
    });

    expect(screen.getAllByText("Company Handbook").length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByLabelText("Changed only"));
    expect(screen.queryByText("Company Handbook")).toBeNull();
    expect(screen.getByText("UNEXPECTED_DOCUMENT_ACCESS")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Inspect evidence/i }));
    expect(screen.getByText("Run evidence detail")).toBeInTheDocument();
    expect(screen.getByText("ACCESS_TEST_EXECUTED")).toBeInTheDocument();

    const downloadSpy = vi
      .spyOn(csvExport, "triggerCsvDownload")
      .mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole("button", { name: /Export CSV metadata/i }));
    expect(downloadSpy).toHaveBeenCalledWith(
      "contextfence-runs-11111111.csv",
      expect.stringContaining("UNEXPECTED_DOCUMENT_ACCESS"),
    );
    expect(screen.getByText(/Exported CSV metadata for 2 persisted run\(s\)/i)).toBeInTheDocument();
  });
});
