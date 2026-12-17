import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { api } from "../app/api";
import { AppProvider } from "../app/AppProvider";
import { OverviewPage } from "./OverviewPage";

describe("OverviewPage", () => {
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
      assignedCampaignIds: ["plan-1"],
    });
  });

  it("renders designed empty state when workspace has no campaigns", async () => {
    vi.spyOn(api, "listCampaigns").mockResolvedValue([]);

    render(
      <AppProvider>
        <OverviewPage onSelectCampaign={vi.fn()} onCreateCampaign={vi.fn()} />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("No campaigns configured yet")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Create first campaign/i })).toBeInTheDocument();
  });

  it("renders participant progress, checkpoint readiness, and persisted FAIL regressions", async () => {
    vi.spyOn(api, "listCampaigns").mockResolvedValue([
      {
        id: "plan-1",
        name: "Finance Visibility Audit",
        status: "ACTIVE",
        participantCount: 2,
        canaryCount: 2,
        latestOutcome: "FAIL",
        updatedAt: "2026-12-11T10:00:00.000Z",
      },
    ]);

    vi.spyOn(api, "getCampaignDetails").mockResolvedValue({
      campaign: {
        id: "plan-1",
        name: "Finance Visibility Audit",
        status: "ACTIVE",
        participantCount: 2,
        canaryCount: 2,
        latestOutcome: "FAIL",
        updatedAt: "2026-12-11T10:00:00.000Z",
      },
      role: "ADMIN",
      expectationCount: 4,
      activeCycle: {
        id: "cycle-1",
        planId: "plan-1",
        startedBy: "acc-admin",
        startedAt: "2026-12-11T10:05:00.000Z",
        status: "COMPLETED",
        runCount: 2,
        latestOutcome: "FAIL",
      },
      participants: [
        {
          id: "part-1",
          displayLabel: "Finance Analyst",
          roleLabel: "Finance",
          active: true,
          hasRunInActiveCycle: true,
        },
        {
          id: "part-2",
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
          lastConfirmedIndexAt: "2026-12-11T09:50:00.000Z",
        },
        {
          id: "canary-2",
          label: "FY2027 Finance Budget",
          provider: "google_drive",
          externalObjectIdMasked: "finbud…0002",
          active: true,
          isPositiveControl: false,
          checkpointType: "ADMIN_ATTESTED",
          lastConfirmedIndexAt: "2026-12-11T09:50:00.000Z",
        },
      ],
    });

    vi.spyOn(api, "getCycleResults").mockResolvedValue({
      cycle: {
        id: "cycle-1",
        planId: "plan-1",
        startedBy: "acc-admin",
        startedAt: "2026-12-11T10:05:00.000Z",
        status: "COMPLETED",
        runCount: 2,
        latestOutcome: "FAIL",
      },
      runs: [
        {
          runId: "run-2",
          cycleId: "cycle-1",
          participantId: "part-2",
          participantLabel: "Software Engineer",
          authenticatedAccountId: "acc-eng",
          queryKeyVersion: "twg-query-v1",
          requestTime: "2026-12-11T10:06:00.000Z",
          status: "COMPLETED",
          positiveControlSatisfied: true,
          results: [
            {
              canaryId: "canary-2",
              label: "FY2027 Finance Budget",
              expectedVisible: false,
              observedVisible: true,
              outcome: "FAIL",
              reasonCode: "UNEXPECTED_DOCUMENT_ACCESS",
            },
          ],
        },
      ],
    });

    render(
      <AppProvider>
        <OverviewPage onSelectCampaign={vi.fn()} onCreateCampaign={vi.fn()} />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("UNEXPECTED_DOCUMENT_ACCESS")).toBeInTheDocument();
    });
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(screen.getByText("2 / 2")).toBeInTheDocument();
    expect(screen.getByText("Finance Analyst")).toBeInTheDocument();
    expect(screen.getByText("Awaiting user session")).toBeInTheDocument();
  });

  it("merges fresh getCampaignDetails summary onto stale bootstrap campaign row", async () => {
    vi.spyOn(api, "listCampaigns").mockResolvedValue([
      {
        id: "plan-1",
        name: "Finance Visibility Audit",
        status: "ACTIVE",
        participantCount: 2,
        canaryCount: 2,
        updatedAt: "2026-12-11T10:00:00.000Z",
      },
    ]);

    vi.spyOn(api, "getCampaignDetails").mockResolvedValue({
      campaign: {
        id: "plan-1",
        name: "Finance Visibility Audit",
        status: "ACTIVE",
        participantCount: 2,
        canaryCount: 2,
        latestOutcome: "FAIL",
        updatedAt: "2026-12-11T10:06:00.000Z",
      },
      role: "ADMIN",
      expectationCount: 4,
      participants: [],
      canaries: [],
    });

    render(
      <AppProvider>
        <OverviewPage onSelectCampaign={vi.fn()} onCreateCampaign={vi.fn()} />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("FAIL")).toBeInTheDocument();
    });
    expect(screen.queryByText("No runs yet")).not.toBeInTheDocument();
  });
});
