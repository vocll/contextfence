import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { api } from "../app/api";
import { AppProvider } from "../app/AppProvider";
import { ParticipantPanel } from "./ParticipantPanel";

describe("ParticipantPanel", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(api, "healthCheck").mockResolvedValue({
      status: "ok",
      timestamp: "2026-12-11T10:00:00.000Z",
      migrationVersionCount: 8,
    });
    vi.spyOn(api, "getCurrentUser").mockResolvedValue({
      accountId: "acc-admin-01",
      tenantId: "tenant-1",
      isAdmin: true,
      assignedCampaignIds: [],
    });
    vi.spyOn(api, "listCampaigns").mockResolvedValue([]);
  });

  it("validates accountId and submits real participant assignment", async () => {
    const addSpy = vi.spyOn(api, "addParticipant").mockResolvedValue({
      id: "part-1",
      displayLabel: "Finance Lead",
      roleLabel: "Finance",
      active: true,
      hasRunInActiveCycle: false,
    });
    const onChanged = vi.fn();

    render(
      <AppProvider>
        <ParticipantPanel
          campaignId="11111111-1111-4111-8111-111111111111"
          participants={[]}
          isAdmin
          isArchived={false}
          onChanged={onChanged}
        />
      </AppProvider>,
    );

    await screen.findByText(/Signed-in session: acc-admin-01/i);

    fireEvent.click(screen.getByRole("button", { name: /Assign participant/i }));
    expect(
      screen.getByText(/Atlassian Account ID must be between 4 and 255 characters/i),
    ).toBeInTheDocument();
    expect(addSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Atlassian Account ID/i), {
      target: { value: "acc-fin-01" },
    });
    fireEvent.change(screen.getByLabelText(/Display label/i), {
      target: { value: "Finance Lead" },
    });
    fireEvent.change(screen.getByLabelText(/Role label/i), {
      target: { value: "Finance" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Assign participant/i }));

    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledWith({
        campaignId: "11111111-1111-4111-8111-111111111111",
        accountId: "acc-fin-01",
        displayLabel: "Finance Lead",
        roleLabel: "Finance",
      });
      expect(onChanged).toHaveBeenCalled();
    });
  });

  it("allows admin to deactivate an active participant after confirmation", async () => {
    const deactivateSpy = vi.spyOn(api, "deactivateParticipant").mockResolvedValue({
      id: "part-1",
      displayLabel: "Finance Lead",
      roleLabel: "Finance",
      active: false,
      hasRunInActiveCycle: false,
    });

    render(
      <AppProvider>
        <ParticipantPanel
          campaignId="11111111-1111-4111-8111-111111111111"
          participants={[
            {
              id: "part-1",
              displayLabel: "Finance Lead",
              roleLabel: "Finance",
              active: true,
              hasRunInActiveCycle: false,
            },
          ]}
          isAdmin
          isArchived={false}
          onChanged={vi.fn()}
        />
      </AppProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: /Deactivate/i }));
    fireEvent.click(screen.getByRole("button", { name: /Deactivate participant/i }));

    await waitFor(() => {
      expect(deactivateSpy).toHaveBeenCalledWith({
        campaignId: "11111111-1111-4111-8111-111111111111",
        participantId: "part-1",
      });
    });
  });
});
