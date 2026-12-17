import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { api } from "../app/api";
import { AppProvider } from "../app/AppProvider";
import type { CanaryView, ParticipantView } from "../types/api";
import { VisibilityMatrixPanel } from "./VisibilityMatrixPanel";

const CAMPAIGN_ID = "11111111-1111-4111-8111-111111111111";

const participants: ParticipantView[] = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    displayLabel: "Finance Analyst",
    roleLabel: "Finance",
    active: true,
    hasRunInActiveCycle: false,
  },
  {
    id: "22222222-2222-4222-8222-222222222202",
    displayLabel: "Software Engineer",
    roleLabel: "Engineering",
    active: true,
    hasRunInActiveCycle: false,
  },
];

const canaries: CanaryView[] = [
  {
    id: "33333333-3333-4333-8333-333333333301",
    label: "Company Handbook",
    provider: "google_drive",
    externalObjectIdMasked: "shared…0001",
    active: true,
    isPositiveControl: true,
    checkpointType: "ADMIN_ATTESTED",
  },
  {
    id: "33333333-3333-4333-8333-333333333302",
    label: "FY2027 Finance Budget",
    provider: "google_drive",
    externalObjectIdMasked: "finbud…0002",
    active: true,
    isPositiveControl: false,
    checkpointType: "ADMIN_ATTESTED",
  },
  {
    id: "33333333-3333-4333-8333-333333333303",
    label: "Engineering Architecture Notes",
    provider: "google_drive",
    externalObjectIdMasked: "engnot…0003",
    active: true,
    isPositiveControl: false,
    checkpointType: "ADMIN_ATTESTED",
  },
];

describe("VisibilityMatrixPanel", () => {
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

  it("refuses to assume unset cells are hidden and saves explicit 3x2 matrix", async () => {
    vi.spyOn(api, "getVisibilityMatrix").mockResolvedValue([]);
    const saveSpy = vi.spyOn(api, "saveVisibilityMatrix").mockResolvedValue([]);
    const onSaved = vi.fn();

    render(
      <AppProvider>
        <VisibilityMatrixPanel
          campaignId={CAMPAIGN_ID}
          participants={participants}
          canaries={canaries}
          isAdmin
          isArchived={false}
          onNavigate={vi.fn()}
          onSaved={onSaved}
        />
      </AppProvider>,
    );

    expect(await screen.findByText(/0 \/ 6 explicit/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Save expected visibility matrix/i }));
    expect(
      screen.getByText(/Unset cells are never assumed hidden \(6 missing\)/i),
    ).toBeInTheDocument();
    expect(saveSpy).not.toHaveBeenCalled();

    const groups = screen.getAllByRole("group");
    expect(groups).toHaveLength(6);

    // Company Handbook -> Finance Visible, Engineering Visible
    fireEvent.click(
      screen
        .getByRole("group", { name: "Company Handbook for Finance Analyst" })
        .querySelector(".cf-matrix-visible")!,
    );
    fireEvent.click(
      screen
        .getByRole("group", { name: "Company Handbook for Software Engineer" })
        .querySelector(".cf-matrix-visible")!,
    );
    // FY2027 Finance Budget -> Finance Visible, Engineering Hidden
    fireEvent.click(
      screen
        .getByRole("group", { name: "FY2027 Finance Budget for Finance Analyst" })
        .querySelector(".cf-matrix-visible")!,
    );
    fireEvent.click(
      screen
        .getByRole("group", { name: "FY2027 Finance Budget for Software Engineer" })
        .querySelector(".cf-matrix-hidden")!,
    );
    // Engineering Architecture Notes -> Finance Hidden, Engineering Visible
    fireEvent.click(
      screen
        .getByRole("group", { name: "Engineering Architecture Notes for Finance Analyst" })
        .querySelector(".cf-matrix-hidden")!,
    );
    fireEvent.click(
      screen
        .getByRole("group", { name: "Engineering Architecture Notes for Software Engineer" })
        .querySelector(".cf-matrix-visible")!,
    );

    expect(screen.getByText(/6 \/ 6 explicit/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Save expected visibility matrix/i }));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith({
        campaignId: CAMPAIGN_ID,
        expectations: expect.arrayContaining([
          {
            participantId: participants[0]!.id,
            canaryId: canaries[1]!.id,
            expectedVisible: true,
          },
          {
            participantId: participants[1]!.id,
            canaryId: canaries[1]!.id,
            expectedVisible: false,
          },
        ]),
      });
      expect(onSaved).toHaveBeenCalled();
    });
  });
});
