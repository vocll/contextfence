import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { api } from "../app/api";
import { AppProvider } from "../app/AppProvider";
import { RunAccessTestPage } from "./RunAccessTestPage";

const CAMPAIGN_ID = "11111111-1111-4111-8111-111111111111";
const CYCLE_ID = "44444444-4444-4444-8444-444444444444";

describe("RunAccessTestPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(api, "healthCheck").mockResolvedValue({
      status: "ok",
      timestamp: "2026-12-11T10:00:00.000Z",
      migrationVersionCount: 8,
    });
    vi.spyOn(api, "getCurrentUser").mockResolvedValue({
      accountId: "acc-eng-01",
      tenantId: "tenant-1",
      isAdmin: false,
      assignedCampaignIds: [CAMPAIGN_ID],
    });
    vi.spyOn(api, "listCampaigns").mockResolvedValue([]);
  });

  it("displays signed-in identity and submits ONLY cycleId when running access test", async () => {
    vi.spyOn(api, "getCampaignDetails").mockResolvedValue({
      campaign: {
        id: CAMPAIGN_ID,
        name: "Finance Boundary Check",
        status: "ACTIVE",
        participantCount: 2,
        canaryCount: 3,
        updatedAt: "2026-12-11T10:00:00.000Z",
      },
      role: "PARTICIPANT",
      expectationCount: 6,
      activeCycle: {
        id: CYCLE_ID,
        planId: CAMPAIGN_ID,
        startedBy: "acc-admin",
        startedAt: "2026-12-11T10:02:00.000Z",
        status: "RUNNING",
        runCount: 1,
      },
      participants: [
        {
          id: "part-fin",
          displayLabel: "Finance Lead",
          roleLabel: "Finance",
          active: true,
          hasRunInActiveCycle: true,
        },
        {
          id: "part-eng",
          displayLabel: "Software Engineer",
          roleLabel: "Engineering",
          active: true,
          hasRunInActiveCycle: false,
        },
      ],
      canaries: [
        {
          id: "canary-1",
          label: "Company Handbook",
          provider: "google_drive",
          externalObjectIdMasked: "shared…0001",
          active: true,
          isPositiveControl: true,
          checkpointType: "ADMIN_ATTESTED",
        },
      ],
    });
    vi.spyOn(api, "listCycles").mockResolvedValue([
      {
        id: CYCLE_ID,
        planId: CAMPAIGN_ID,
        startedBy: "acc-admin",
        startedAt: "2026-12-11T10:02:00.000Z",
        status: "RUNNING",
        runCount: 1,
      },
    ]);
    const runSpy = vi.spyOn(api, "runMyAccessTest").mockResolvedValue({
      runId: "run-1",
      cycleId: CYCLE_ID,
      authenticatedUserLabel: "Software Engineer (acc-eng-01)",
      queryKeyVersion: "twg-query-v1",
      requestTime: "2026-12-11T10:03:00.000Z",
      outcome: "FAIL",
      positiveControlSatisfied: true,
      results: [
        {
          canaryId: "canary-1",
          label: "Company Handbook",
          expectedVisible: true,
          observedVisible: true,
          outcome: "PASS",
          reasonCode: "EXPECTED_VISIBILITY_MATCH",
        },
      ],
    });

    render(
      <AppProvider>
        <RunAccessTestPage campaignId={CAMPAIGN_ID} onNavigate={vi.fn()} />
      </AppProvider>,
    );

    expect(await screen.findByText("acc-eng-01")).toBeInTheDocument();
    expect(screen.getByText(/Assigned active participant/i)).toBeInTheDocument();
    expect(screen.getByText("Company Handbook: Admin attested")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Run my access test/i }));

    await waitFor(() => {
      expect(runSpy).toHaveBeenCalledTimes(1);
      expect(runSpy).toHaveBeenCalledWith({ cycleId: CYCLE_ID });
      expect(screen.getByText("Software Engineer (acc-eng-01)")).toBeInTheDocument();
    });
  });
});
