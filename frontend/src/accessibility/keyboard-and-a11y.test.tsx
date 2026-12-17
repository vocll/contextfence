import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import App from "../App";
import { api } from "../app/api";

describe("Keyboard navigation, landmarks, and focus management (Task 068)", () => {
  beforeEach(() => {
    window.location.hash = "#/";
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
    vi.spyOn(api, "listCampaigns").mockResolvedValue([
      {
        id: "plan-1",
        name: "Finance Boundary",
        status: "ACTIVE",
        participantCount: 2,
        canaryCount: 3,
        updatedAt: "2026-12-11T10:00:00.000Z",
      },
    ]);
    vi.spyOn(api, "getCampaignDetails").mockResolvedValue({
      campaign: {
        id: "plan-1",
        name: "Finance Boundary",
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
    vi.spyOn(api, "getVisibilityMatrix").mockResolvedValue([]);
    vi.spyOn(api, "listCycles").mockResolvedValue([]);
    vi.spyOn(api, "getAuditHistory").mockResolvedValue([]);
  });

  it("maintains single main heading landmark, skip link, and moves focus on navigation", async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
    });

    const skipLink = screen.getByRole("link", { name: "Skip to main content" });
    expect(skipLink).toHaveAttribute("href", "#main-heading");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Workspace navigation" })).toBeInTheDocument();

    const primaryNav = screen.getByRole("navigation", { name: "Primary" });
    const navButton = within(primaryNav).getByRole("button", { name: /Campaign Setup/i });
    expect(navButton).toHaveAttribute("title", "Campaign Setup");
    fireEvent.click(navButton);

    const nextHeading = await screen.findByRole("heading", { level: 1, name: "Campaign Setup" });
    expect(nextHeading).toHaveAttribute("id", "main-heading");
    await waitFor(() => {
      expect(document.activeElement).toBe(nextHeading);
    });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("opens accessible mobile drawer dialog and closes cleanly", async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
    });

    const trigger = screen.getByRole("button", { name: "Open navigation menu" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const closeBtn = screen.getByRole("button", { name: "Close navigation menu" });
    expect(closeBtn).toBeInTheDocument();

    fireEvent.click(closeBtn);
    await waitFor(() => {
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });
  });
});
