import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { api } from "../app/api";
import { AppProvider } from "../app/AppProvider";
import { CanaryRegistryPage } from "./CanaryRegistryPage";

const CAMPAIGN_ID = "11111111-1111-4111-8111-111111111111";

describe("CanaryRegistryPage", () => {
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
    vi.spyOn(api, "getCampaignDetails").mockResolvedValue({
      campaign: {
        id: CAMPAIGN_ID,
        name: "Finance Boundary Check",
        status: "DRAFT",
        participantCount: 2,
        canaryCount: 1,
        updatedAt: "2026-12-11T10:00:00.000Z",
      },
      role: "ADMIN",
      expectationCount: 0,
      participants: [],
      canaries: [],
    });
  });

  it("validates canary metadata, registers ADMIN_ATTESTED canary, and confirms indexing checkpoint", async () => {
    vi.spyOn(api, "listCanaries").mockResolvedValue([
      {
        id: "canary-1",
        label: "Company Handbook",
        provider: "google_drive",
        externalObjectIdMasked: "shared…0001",
        sourceUrl: "https://drive.google.com/file/d/shared0001/view",
        active: true,
        isPositiveControl: true,
        checkpointType: "UNKNOWN",
      },
    ]);
    const registerSpy = vi.spyOn(api, "registerCanary").mockResolvedValue({
      id: "canary-2",
      label: "FY2027 Finance Budget",
      provider: "google_drive",
      externalObjectIdMasked: "finbud…0002",
      active: true,
      isPositiveControl: false,
      checkpointType: "ADMIN_ATTESTED",
      lastConfirmedIndexAt: "2026-12-11T10:15:00.000Z",
      checkpointActorAccountId: "acc-admin",
    });
    const updateSpy = vi.spyOn(api, "updateCanary").mockResolvedValue({
      id: "canary-1",
      label: "Company Handbook",
      provider: "google_drive",
      externalObjectIdMasked: "shared…0001",
      active: true,
      isPositiveControl: true,
      checkpointType: "ADMIN_ATTESTED",
      lastConfirmedIndexAt: "2026-12-11T10:16:00.000Z",
      checkpointActorAccountId: "acc-admin",
    });

    render(
      <AppProvider>
        <CanaryRegistryPage campaignId={CAMPAIGN_ID} onNavigate={vi.fn()} />
      </AppProvider>,
    );

    expect(await screen.findByText("Company Handbook")).toBeInTheDocument();
    expect(screen.getByText("Unverified")).toBeInTheDocument();
    expect(screen.getByText(/Unverified — confirm sync checkpoint/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Unset positive control/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Confirm indexed/i }));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          campaignId: CAMPAIGN_ID,
          canaryId: "canary-1",
        }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /Register canary/i }));
    expect(screen.getByText(/Canary label is required/i)).toBeInTheDocument();
    expect(registerSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Canary label/i), {
      target: { value: "FY2027 Finance Budget" },
    });
    fireEvent.change(screen.getByLabelText(/Stable external object ID/i), {
      target: { value: "fin-doc-external-0002" },
    });
    fireEvent.change(screen.getByLabelText(/Source link/i), {
      target: { value: "javascript:alert(1)" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Register canary/i }));
    expect(screen.getByText(/must be a valid http:\/\/ or https:\/\//i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Source link/i), {
      target: { value: "https://drive.google.com/file/d/finbud0002/view" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Register canary/i }));

    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledWith({
        campaignId: CAMPAIGN_ID,
        label: "FY2027 Finance Budget",
        provider: "google_drive",
        externalObjectId: "fin-doc-external-0002",
        sourceUrl: "https://drive.google.com/file/d/finbud0002/view",
        isPositiveControl: false,
        checkpointType: "ADMIN_ATTESTED",
      });
    });
  });
});
