import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { api } from "../app/api";
import { AppProvider } from "../app/AppProvider";
import { CampaignSetupPage } from "./CampaignSetupPage";

describe("CampaignSetupPage", () => {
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
      assignedCampaignIds: [],
    });
    vi.spyOn(api, "listCampaigns").mockResolvedValue([]);
  });

  it("validates campaign name inline and creates campaign on valid submission", async () => {
    const createSpy = vi.spyOn(api, "createCampaign").mockResolvedValue({
      id: "plan-123",
      name: "Finance Boundary Check",
      status: "DRAFT",
      participantCount: 0,
      canaryCount: 0,
      updatedAt: "2026-12-11T10:05:00.000Z",
    });
    const onNavigate = vi.fn();

    render(
      <AppProvider>
        <CampaignSetupPage onNavigate={onNavigate} />
      </AppProvider>,
    );

    const nameInput = await screen.findByLabelText(/Campaign name/i);
    fireEvent.click(screen.getByRole("button", { name: /Create campaign/i }));
    expect(screen.getByText("Campaign name is required.")).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "  Finance Boundary Check  " } });
    fireEvent.click(screen.getByRole("button", { name: /Create campaign/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({ name: "Finance Boundary Check" });
      expect(onNavigate).toHaveBeenCalledWith("/campaigns/plan-123");
    });
  });

  it("loads existing campaign details, updates name, and confirms archive", async () => {
    vi.spyOn(api, "getVisibilityMatrix").mockResolvedValue([]);
    vi.spyOn(api, "getCampaignDetails").mockResolvedValue({
      campaign: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Initial Campaign",
        status: "ACTIVE",
        participantCount: 2,
        canaryCount: 3,
        updatedAt: "2026-12-11T10:05:00.000Z",
      },
      role: "ADMIN",
      expectationCount: 6,
      participants: [],
      canaries: [],
    });
    const updateSpy = vi.spyOn(api, "updateCampaign").mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      name: "Renamed Campaign",
      status: "ACTIVE",
      participantCount: 2,
      canaryCount: 3,
      updatedAt: "2026-12-11T10:06:00.000Z",
    });
    const archiveSpy = vi.spyOn(api, "archiveCampaign").mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      name: "Renamed Campaign",
      status: "ARCHIVED",
      participantCount: 2,
      canaryCount: 3,
      updatedAt: "2026-12-11T10:07:00.000Z",
    });

    render(
      <AppProvider>
        <CampaignSetupPage campaignId="11111111-1111-4111-8111-111111111111" onNavigate={vi.fn()} />
      </AppProvider>,
    );

    const nameInput = await screen.findByLabelText(/Campaign name/i);
    expect(nameInput).toHaveValue("Initial Campaign");

    fireEvent.change(nameInput, { target: { value: "Renamed Campaign" } });
    fireEvent.click(screen.getByRole("button", { name: /Save campaign changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith({
        campaignId: "11111111-1111-4111-8111-111111111111",
        name: "Renamed Campaign",
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /^Archive campaign$/i }));
    const confirmButtons = screen.getAllByRole("button", { name: /^Archive campaign$/i });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]!);

    await waitFor(() => {
      expect(archiveSpy).toHaveBeenCalledWith({
        campaignId: "11111111-1111-4111-8111-111111111111",
      });
    });
  });
});
