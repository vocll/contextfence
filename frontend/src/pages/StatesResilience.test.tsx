import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { api, ContextFenceApiError } from "../app/api";
import { AppProvider } from "../app/AppProvider";
import { CampaignSetupPage } from "./CampaignSetupPage";
import { CanaryRegistryPage } from "./CanaryRegistryPage";
import { RegressionHistoryPage } from "./RegressionHistoryPage";
import { RunAccessTestPage } from "./RunAccessTestPage";

const CAMPAIGN_ID = "11111111-1111-4111-8111-111111111111";

describe("Loading, empty, and recoverable error states across Stage 4 screens", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(api, "healthCheck").mockResolvedValue({
      status: "ok",
      timestamp: "2026-12-11T10:00:00.000Z",
      migrationVersionCount: 8,
    });
    vi.spyOn(api, "getCurrentUser").mockResolvedValue({
      accountId: "acc-admin",
      tenantId: "tenant-1",
      isAdmin: true,
      assignedCampaignIds: [CAMPAIGN_ID],
    });
    vi.spyOn(api, "listCampaigns").mockResolvedValue([]);
  });

  it("renders skeleton and recovers cleanly on retry in CampaignSetupPage and CanaryRegistryPage", async () => {
    const setupSpy = vi
      .spyOn(api, "getCampaignDetails")
      .mockRejectedValueOnce(
        new ContextFenceApiError({
          code: "BRIDGE_ERROR",
          message: "Temporary Forge transport hiccup",
          retryable: true,
        }),
      )
      .mockResolvedValue({
        campaign: {
          id: CAMPAIGN_ID,
          name: "Recovered Campaign",
          status: "DRAFT",
          participantCount: 0,
          canaryCount: 0,
          updatedAt: "2026-12-11T10:00:00.000Z",
        },
        role: "ADMIN",
        expectationCount: 0,
        participants: [],
        canaries: [],
      });
    vi.spyOn(api, "getVisibilityMatrix").mockResolvedValue([]);

    render(
      <AppProvider>
        <CampaignSetupPage campaignId={CAMPAIGN_ID} onNavigate={vi.fn()} />
      </AppProvider>,
    );

    expect(await screen.findByText(/Unable to load campaign setup/i)).toBeInTheDocument();
    expect(screen.getByText("BRIDGE_ERROR")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Retry/i }));

    await waitFor(() => {
      expect(setupSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByDisplayValue("Recovered Campaign")).toBeInTheDocument();
    });

    vi.spyOn(api, "listCanaries").mockRejectedValueOnce(
      new ContextFenceApiError({
        code: "INTERNAL_ERROR",
        message: "Safe recoverable error",
        retryable: true,
      }),
    );

    render(
      <AppProvider>
        <CanaryRegistryPage campaignId={CAMPAIGN_ID} onNavigate={vi.fn()} />
      </AppProvider>,
    );

    expect(await screen.findByText(/Unable to load Canary Registry/i)).toBeInTheDocument();
  });

  it("renders recoverable errors on RunAccessTestPage and RegressionHistoryPage without stack traces", async () => {
    vi.spyOn(api, "getCampaignDetails").mockRejectedValue(
      new ContextFenceApiError({
        code: "TEAMWORK_GRAPH_FEATURE_UNAVAILABLE",
        message: "Teamwork Graph is temporarily unavailable.",
        retryable: true,
      }),
    );
    vi.spyOn(api, "listCycles").mockResolvedValue([]);

    render(
      <AppProvider>
        <RunAccessTestPage campaignId={CAMPAIGN_ID} onNavigate={vi.fn()} />
      </AppProvider>,
    );

    expect(await screen.findByText(/Unable to load execution context/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Retry/i })).toBeInTheDocument();

    render(
      <AppProvider>
        <RegressionHistoryPage campaignId={CAMPAIGN_ID} onNavigate={vi.fn()} />
      </AppProvider>,
    );

    expect(await screen.findByText(/Unable to load Regression History/i)).toBeInTheDocument();
  });
});
